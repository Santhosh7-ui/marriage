'use client';

import React from 'react';
import styles from './AntigravityLogo.module.scss';

export default function AntigravityLogo() {
  return (
    <div className={styles.container}>
      <h1 className={styles.srOnly}>SANTHOSH &amp; AMBIKA</h1>
      <img
        src="/crest-logo.png"
        alt="Santhosh & Ambika"
        className={styles.crestImage}
        width={938}
        height={564}
        decoding="async"
      />
    </div>
  );
}
