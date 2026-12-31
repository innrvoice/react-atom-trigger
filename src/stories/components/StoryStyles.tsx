import React from 'react';

export const sentinelStyles = `
  .atom-trigger-header-root {
    height: min(1000px, calc(100vh - 40px));
  }

  .atom-trigger-viewport-log {
    position: fixed;
    top: 16px;
    right: 16px;
    max-width: calc(100% - 32px);
  }

  @media (max-width: 964px) {
    .atom-trigger-header-root {
      height: clamp(300px, calc(100vh - 200px), 1000px);
    }

    .atom-trigger-viewport-log {
      top: auto;
      bottom: 16px;
    }
  }

  .atom-trigger-sentinel {
    display: block !important;
    width: 100%;
    height: 2px;
    background: violet;
  }

  .atom-trigger-sentinel--vertical {
    display: inline-block !important;
    width: 2px;
    min-width: 2px;
    height: 160px;
    background: violet;
  }
`;

export function StorySentinelStyles() {
  return <style>{sentinelStyles}</style>;
}
