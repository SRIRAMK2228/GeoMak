import React from 'react';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
  onClick?: (e?: any) => void;
  type?: 'button' | 'submit' | 'reset';
  fullWidth?: boolean;
  style?: React.CSSProperties;
  className?: string;
  title?: string;
}

const variants: Record<string, React.CSSProperties> = {
  primary: { backgroundColor: '#2563EB', color: '#FFFFFF', border: '1px solid #2563EB' },
  secondary: { backgroundColor: '#F1F5F9', color: '#172B4D', border: '1px solid #E2E8F0' },
  outline: { backgroundColor: 'transparent', color: '#172B4D', border: '1px solid #E2E8F0' },
  ghost: { backgroundColor: 'transparent', color: '#172B4D', border: '1px solid transparent' },
  danger: { backgroundColor: '#DC4444', color: '#FFFFFF', border: '1px solid #DC4444' },
};

const hoverVariants: Record<string, React.CSSProperties> = {
  primary: { backgroundColor: '#1D4ED8' },
  secondary: { backgroundColor: '#E2E8F0' },
  outline: { backgroundColor: '#F8FAFC' },
  ghost: { backgroundColor: '#F8FAFC' },
  danger: { backgroundColor: '#B91C1C' },
};

const sizes: Record<string, React.CSSProperties> = {
  sm: { height: '28px', padding: '0 10px', fontSize: '12px' },
  md: { height: '36px', padding: '0 14px', fontSize: '14px' },
  lg: { height: '40px', padding: '0 18px', fontSize: '14px' },
};

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  children,
  icon,
  disabled = false,
  onClick,
  type = 'button',
  fullWidth = false,
  style,
  className = '',
  title,
}) => {
  const [hovered, setHovered] = React.useState(false);

  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    borderRadius: '6px',
    fontWeight: 500,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    transition: 'all 150ms ease',
    fontFamily: 'inherit',
    width: fullWidth ? '100%' : undefined,
    ...variants[variant],
    ...sizes[size],
    ...(hovered && !disabled ? hoverVariants[variant] : {}),
    ...style,
  };

  return (
    <button
      type={type}
      className={className}
      title={title}
      style={baseStyle}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {icon && <span style={{ display: 'flex', alignItems: 'center' }}>{icon}</span>}
      {children}
    </button>
  );
};

export default Button;
