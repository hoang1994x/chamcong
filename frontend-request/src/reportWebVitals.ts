const reportWebVitals = (onPerfEntry?: (metric: any) => void) => {
  if (onPerfEntry && onPerfEntry instanceof Function) {
    import('web-vitals').then((wv: any) => {
      const { onCLS, onFID, onFCP, onLCP, onTTFB, getCLS, getFID, getFCP, getLCP, getTTFB } = wv;
      (onCLS || getCLS)?.(onPerfEntry);
      (onFID || getFID)?.(onPerfEntry);
      (onFCP || getFCP)?.(onPerfEntry);
      (onLCP || getLCP)?.(onPerfEntry);
      (onTTFB || getTTFB)?.(onPerfEntry);
    }).catch(() => {});
  }
};

export default reportWebVitals;
