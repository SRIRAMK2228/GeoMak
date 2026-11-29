import React from 'react';
import { getStatusColor } from '../../utils';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

const colorMap: Record<string, { bg: string; text: string }> = {
  success: { bg: '#ECFDF5', text: '#16845B' },
  warning: { bg: '#FFFBEB', text: '#D97706' },
  danger: { bg: '#FEF2F2', text: '#DC4444' },
  info: { bg: '#EFF6FF', text: '#2563EB' },
  neutral: { bg: '#F1F5F9', text: '#64748B' },
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const colorKey = getStatusColor(status);
  const colors = colorMap[colorKey] || colorMap.neutral;

  const style: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    padding: size === 'sm' ? '2px 8px' : '3px 10px',
    fontSize: size === 'sm' ? '11px' : '12px',
    fontWeight: 500,
    lineHeight: '16px',
    borderRadius: '10px',
    backgroundColor: colors.bg,
    color: colors.text,
    whiteSpace: 'nowrap',
  };

  return <span style={style}>{status}</span>;
};

export default StatusBadge;
