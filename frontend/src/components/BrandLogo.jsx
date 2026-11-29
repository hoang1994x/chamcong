import React from 'react';

/**
 * Logo DKPharma.
 * TODO: thay bằng file logo chính thức (đặt vào frontend/public/logo-dkpharma.svg rồi dùng <img>).
 */
export default function BrandLogo({ compact = false }) {
  return (
    <div className="brand-mark" aria-label="DK Pharma">
      <span className="brand-mark-dk">DK</span>
      {!compact && <span className="brand-mark-pharma">Pharma</span>}
    </div>
  );
}

