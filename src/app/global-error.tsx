'use client';

// Last resort, for when the root layout itself breaks. Without this file that
// was a blank white page. Styles are inline because the stylesheet may be part
// of what failed.
export default function RootCrash() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          boxSizing: 'border-box',
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#f6f4ef',
          color: '#111111',
        }}
      >
        <h1 style={{ fontSize: 28, margin: '0 0 8px' }}>Something broke</h1>
        <p style={{ margin: '0 0 20px', color: '#555555' }}>
          We bailed on that trick. Give it another go.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            minHeight: 44,
            padding: '0 24px',
            border: 0,
            borderRadius: 9999,
            background: '#ff5a1f',
            color: '#ffffff',
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          Reload Sesh
        </button>
      </body>
    </html>
  );
}
