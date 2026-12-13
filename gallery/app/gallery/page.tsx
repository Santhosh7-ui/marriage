'use client';

import { useState, useEffect, useRef } from 'react';
import CurvedFilmstrip from '@/app/components/gallery/CurvedFilmstrip';
import GalleryPreview from '@/app/components/gallery/GalleryPreview';
import CarouselView from '@/app/components/gallery/CarouselView';
import Navigation from '@/app/components/Navigation';
import { optimizePhotoForUpload } from '@/lib/imageOptimizer';
import styles from './GalleryPage.module.scss';

export default function GalleryPage() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [role, setRole] = useState<'guest' | 'admin'>('guest');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'curved' | 'carousel'>('curved');
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = role === 'admin';

  // ── Timer ref to avoid leaking setTimeout on unmount ──────────────────────
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showActionMessage = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setActionMessage(msg);
    toastTimerRef.current = setTimeout(() => setActionMessage(null), 3000);
  };

  // Clear timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // ── Delete handler — fixed stale closure bug ───────────────────────────────
  const handleDeletePhoto = async (key: string) => {
    if (!window.confirm('Are you sure you want to delete this photo from the gallery?')) return;
    try {
      const res = await fetch(`/api/photos?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
      if (!res.ok) {
        alert('Failed to delete photo');
        return;
      }
      showActionMessage('Photo deleted successfully');
      // Derive new index inside setPhotos so we always reference the latest array
      setPhotos((prev) => {
        const next = prev.filter((p) => p !== key);
        setSelectedIndex((idx) => (idx >= next.length ? Math.max(0, next.length - 1) : idx));
        return next;
      });
    } catch (err) {
      console.error(err);
      alert('Failed to delete photo');
    }
  };

  const handleFavoritePhoto = async (key: string) => {
    try {
      const res = await fetch('/api/photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, action: 'favorite' }),
      });
      if (res.ok) {
        showActionMessage('Added to favorites!');
      } else {
        alert('Failed to favorite photo');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to favorite photo');
    }
  };

  const handleDownloadPhoto = (key: string) => {
    const link = document.createElement('a');
    link.href = `/api/image?key=${encodeURIComponent(key)}&download=true`;
    link.download = key.split('/').pop() || 'wedding-photo.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showActionMessage('Downloading photo...');
  };

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let uploadedCount = 0;
    const newKeys: string[] = [];
    const fileArray = Array.from(files);

    try {
      for (let i = 0; i < fileArray.length; i++) {
        const rawFile = fileArray[i];
        showActionMessage(`Optimizing & uploading ${i + 1} / ${fileArray.length}...`);

        const formData = new FormData();
        try {
          const { mainFile, thumbFile } = await optimizePhotoForUpload(rawFile);
          formData.append('file', mainFile);
          formData.append('thumbnail', thumbFile);
        } catch {
          // Fallback to original file if browser cannot decode format
          formData.append('file', rawFile);
        }

        const res = await fetch('/api/photos', { method: 'PUT', body: formData });
        if (res.ok) {
          const data = await res.json();
          if (data.key) newKeys.push(data.key);
          uploadedCount++;
        }
      }
      if (uploadedCount > 0) {
        setPhotos((prev) => [...newKeys, ...prev]);
        setSelectedIndex(0);
        showActionMessage(`Uploaded & optimized ${uploadedCount} photo${uploadedCount > 1 ? 's' : ''}!`);
      } else {
        alert('Failed to upload photo');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to upload photo');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // ── Data fetching ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchPhotos() {
      try {
        const res = await fetch('/api/photos');
        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        const data = await res.json();
        setPhotos(data.photos || []);
        if (data.role === 'admin' || data.role === 'guest') {
          setRole(data.role);
        }
      } catch (err) {
        console.error('Failed to load photos:', err);
        setError('Could not load photos. Please try refreshing the page.');
      } finally {
        setLoading(false);
      }
    }
    fetchPhotos();
  }, []);

  // ── Preload adjacent full-res photos for instant navigation ────────────────
  useEffect(() => {
    if (photos.length === 0) return;
    const offsets = [-1, 1, 2];
    const preloaders: HTMLImageElement[] = [];
    for (const offset of offsets) {
      const idx = (selectedIndex + offset + photos.length) % photos.length;
      if (idx === selectedIndex) continue;
      const img = new window.Image();
      img.decoding = 'async';
      img.src = `/api/image?key=${encodeURIComponent(photos[idx])}`;
      preloaders.push(img);
    }
    return () => {
      preloaders.length = 0;
    };
  }, [photos, selectedIndex]);

  // ── Keyboard navigation ────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (photos.length === 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setSelectedIndex((prev) => (prev + 1) % photos.length);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setSelectedIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photos.length]);

  // ── Render states ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className={styles.loadingState}>
        <div className={styles.loadingPulse}>Loading gallery...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.loadingState}>
        <p style={{ color: '#ff6b6b', marginBottom: '1rem' }}>{error}</p>
        <button
          onClick={() => { setError(null); setLoading(true); window.location.reload(); }}
          style={{
            padding: '10px 24px', borderRadius: '50px',
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.3)',
            color: 'white', cursor: 'pointer', fontSize: '0.9rem',
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className={styles.loadingState}>
        <p>No photos found in the gallery.</p>
      </div>
    );
  }

  const selectedPhoto = photos[selectedIndex];

  return (
    <div className={styles.page}>
      {/* Toast Notification */}
      {actionMessage && (
        <div style={{
          position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(0,0,0,0.8)', color: 'white', padding: '12px 24px',
          borderRadius: '50px', zIndex: 1000, backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255,255,255,0.2)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
        }}>
          {actionMessage}
        </div>
      )}

      {/* Navigation */}
      <Navigation
        title="Santhosh & Ambika"
        isGallery={true}
        viewMode={viewMode}
        setViewMode={(mode: string) => setViewMode(mode as 'carousel' | 'curved')}
      />

      {/* Admin Upload Button */}
      {isAdmin && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => handleUploadPhotos(e.target.files)}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              zIndex: 900,
              padding: '12px 20px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #e6c875, #d4af37)',
              color: '#0b0b0d',
              fontWeight: 600,
              fontSize: '0.9rem',
              border: 'none',
              cursor: uploading ? 'wait' : 'pointer',
              boxShadow: '0 8px 24px rgba(212, 175, 55, 0.35)',
            }}
          >
            {uploading ? 'Uploading...' : '+ Add Photo'}
          </button>
        </>
      )}

      {/* Main Content Area */}
      <div className={styles.content}>
        {viewMode === 'carousel' && (
          <CarouselView
            photos={photos}
            selectedIndex={selectedIndex}
            onSelect={setSelectedIndex}
            isAdmin={isAdmin}
            onDownload={handleDownloadPhoto}
            onDelete={isAdmin ? handleDeletePhoto : undefined}
            onFavorite={isAdmin ? handleFavoritePhoto : undefined}
          />
        )}

        {viewMode === 'curved' && (
          <>
            {/* Desktop Left side: Curved Filmstrip */}
            <CurvedFilmstrip
              photos={photos}
              selectedIndex={selectedIndex}
              onSelect={setSelectedIndex}
            />

            {/* Right side (Desktop) / Top side (Mobile): Preview area */}
            <GalleryPreview
              photoKey={selectedPhoto}
              title={`Memory ${selectedIndex + 1}`}
              date="22 de Agosto 2012"
              totalPhotos={photos.length}
              isAdmin={isAdmin}
              onDownload={handleDownloadPhoto}
              onDelete={isAdmin ? handleDeletePhoto : undefined}
              onFavorite={isAdmin ? handleFavoritePhoto : undefined}
            />

            {/* Mobile Bottom side: Horizontal Filmstrip */}
            <div className={styles.mobileStrip}>
              {photos.map((photoKey, index) => (
                <div
                  key={photoKey}
                  onClick={() => setSelectedIndex(index)}
                  className={`${styles.mobileThumb} ${index === selectedIndex ? styles['mobileThumb--active'] : ''}`}
                >
                  <img
                    src={`/api/image?key=${encodeURIComponent(photoKey)}&thumb=true`}
                    alt={`Thumbnail ${index + 1}`}
                    className={styles.mobileThumbImg}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
