import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import Button from '../ui/Button';

interface Props {
  children: ReactNode;
  moduleName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Geomak - ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    try {
      localStorage.removeItem('prodesk_employees');
      localStorage.removeItem('prodesk_visas');
      localStorage.removeItem('prodesk_insurance');
      localStorage.removeItem('prodesk_licenses');
      localStorage.removeItem('prodesk_tasks');
      localStorage.removeItem('prodesk_documents');
    } catch {}
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  private handleReload = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '40px 20px',
            maxWidth: '600px',
            margin: '40px auto',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              backgroundColor: '#FEF2F2',
              color: '#DC4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <AlertTriangle size={28} />
          </div>

          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#172B4D', margin: '0 0 8px 0' }}>
            {this.props.moduleName || 'Page'} Render Error Detected
          </h2>

          <p style={{ fontSize: '13px', color: '#64748B', lineHeight: '1.6', margin: '0 0 20px 0' }}>
            An unexpected error occurred while rendering this module. You can reload the page or reset the local cache.
          </p>

          {this.state.error && (
            <div
              style={{
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '6px',
                padding: '10px 14px',
                fontSize: '12px',
                color: '#DC4444',
                fontFamily: 'monospace',
                textAlign: 'left',
                marginBottom: '20px',
                overflowX: 'auto',
              }}
            >
              {this.state.error.message || String(this.state.error)}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            <Button variant="secondary" onClick={this.handleReload}>
              <RotateCcw size={14} style={{ marginRight: '6px' }} /> Retry Loading
            </Button>
            <Button variant="primary" onClick={this.handleReset}>
              Clear Cache & Reload
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                window.location.href = '/dashboard';
              }}
            >
              <Home size={14} style={{ marginRight: '6px' }} /> Go to Dashboard
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
