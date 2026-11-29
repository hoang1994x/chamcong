import React, { useState } from 'react';

export default function BrandLogo({ compact = false }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div className="brand-mark" aria-label="DK Pharma">
        <span className="brand-mark-dk">DK</span>
        {!compact && <span className="brand-mark-pharma">Pharma</span>}
      </div>
    );
  }

  return (
    <img
      src="/dkpharmalogo.png"
      alt="DKPharma"
      onError={() => setImgError(true)}
      style={{
        height: compact ? 28 : 34,
        width: 'auto',
        objectFit: 'contain',
        display: 'block',
      }}
    />
  );
}
