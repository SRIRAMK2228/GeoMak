import React from 'react';

export interface CardProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  padding?: 'none' | 'sm' | 'md';
  noBorder?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  title,
  subtitle,
  headerAction,
  padding = 'md',
  noBorder = false,
  style,
}) => {
  const paddingStyles: Record<string, string> = {
    none: '0',
    sm: '12px 16px',
    md: '18px 20px',
  };

  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: noBorder ? 'none' : '1px solid #E2E8F0',
        borderRadius: '8px',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
        display: 'flex',
        flexDirection: 'column',
        ...style,
      }}
    >
      {(title || headerAction) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <div>
            {title && (
              <h3
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#172B4D',
                  margin: 0,
                }}
              >
                {title}
              </h3>
            )}
            {subtitle && (
              <p
                style={{
                  fontSize: '13px',
                  color: '#64748B',
                  margin: '2px 0 0 0',
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      <div style={{ padding: paddingStyles[padding], flex: 1 }}>{children}</div>
    </div>
  );
};

export interface KPICardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: string; positive: boolean };
  color?: 'blue' | 'green' | 'amber' | 'red' | 'gray';
  onClick?: () => void;
}

const colorPalette = {
  blue: { bg: '#EFF6FF', text: '#2563EB', border: '#2563EB' },
  green: { bg: '#ECFDF5', text: '#16845B', border: '#16845B' },
  amber: { bg: '#FFFBEB', text: '#D97706', border: '#D97706' },
  red: { bg: '#FEF2F2', text: '#DC4444', border: '#DC4444' },
  gray: { bg: '#F1F5F9', text: '#64748B', border: '#94A3B8' },
};

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  icon,
  trend,
  color = 'blue',
  onClick,
}) => {
  const chosenColor = colorPalette[color] || colorPalette.blue;

  return (
    <div
      onClick={onClick}
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: '8px',
        padding: '16px 18px',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.03)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 150ms ease, box-shadow 150ms ease',
      }}
      onMouseEnter={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = '#CBD5E1';
          e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
        }
      }}
      onMouseLeave={(e) => {
        if (onClick) {
          e.currentTarget.style.borderColor = '#E2E8F0';
          e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.03)';
        }
      }}
    >
      <div>
        <div style={{ fontSize: '13px', fontWeight: 500, color: '#64748B', marginBottom: '6px' }}>
          {title}
        </div>
        <div style={{ fontSize: '24px', fontWeight: 700, color: '#172B4D', lineHeight: 1.1 }}>
          {value}
        </div>
        {trend && (
          <div
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: trend.positive ? '#16845B' : '#DC4444',
              marginTop: '6px',
            }}
          >
            {trend.positive ? '↑' : '↓'} {trend.value}
          </div>
        )}
      </div>
      <div
        style={{
          width: '42px',
          height: '42px',
          borderRadius: '8px',
          backgroundColor: chosenColor.bg,
          color: chosenColor.text,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
    </div>
  );
};

export default Card;
