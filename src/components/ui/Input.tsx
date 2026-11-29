import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  id,
  className = '',
  style,
  ...props
}) => {
  const inputId = id || props.name;
  const isDate = props.type === 'date';

  // Automatically enforce 4-digit year limit (DD - MM - YYYY) on all date inputs
  const resolvedProps = isDate
    ? {
        ...props,
        min: props.min || '1900-01-01',
        max: props.max || '9999-12-31',
        onInput: (e: any) => {
          if (e.currentTarget?.value) {
            const parts = e.currentTarget.value.split('-');
            // Strictly clamp year to first 4 digits (e.g. 2023). Never allow extra digits.
            if (parts[0] && parts[0].length > 4) {
              parts[0] = parts[0].slice(0, 4);
              e.currentTarget.value = parts.join('-');
            }
          }
          props.onInput?.(e);
        },
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
          if (e.target.value) {
            const parts = e.target.value.split('-');
            // Strictly clamp year to first 4 digits (e.g. 2023). Never allow extra digits.
            if (parts[0] && parts[0].length > 4) {
              parts[0] = parts[0].slice(0, 4);
              e.target.value = parts.join('-');
            }
          }
          props.onChange?.(e);
        },
      }
    : props;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: '14px' }}>
      {label && (
        <label
          htmlFor={inputId}
          style={{
            fontSize: '13px',
            fontWeight: 500,
            color: '#172B4D',
            marginBottom: '4px',
          }}
        >
          {label}
          {props.required && <span style={{ color: '#DC4444', marginLeft: '3px' }}>*</span>}
        </label>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {icon && (
          <div
            style={{
              position: 'absolute',
              left: '10px',
              display: 'flex',
              alignItems: 'center',
              color: '#64748B',
              pointerEvents: 'none',
            }}
          >
            {icon}
          </div>
        )}
        <input
          id={inputId}
          {...resolvedProps}
          style={{
            width: '100%',
            height: '36px',
            padding: icon ? '0 12px 0 34px' : '0 12px',
            fontSize: '14px',
            color: props.disabled || props.readOnly ? '#475569' : '#172B4D',
            backgroundColor: props.disabled || props.readOnly ? '#F8FAFC' : '#FFFFFF',
            border: `1px solid ${error ? '#DC4444' : '#E2E8F0'}`,
            borderRadius: '6px',
            outline: 'none',
            cursor: props.disabled || props.readOnly ? 'not-allowed' : 'text',
            transition: 'border-color 150ms ease, box-shadow 150ms ease',
            ...style,
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = error ? '#DC4444' : '#2563EB';
            e.currentTarget.style.boxShadow = '0 0 0 1px #2563EB';
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = error ? '#DC4444' : '#E2E8F0';
            e.currentTarget.style.boxShadow = 'none';
          }}
        />
      </div>
      {error && (
        <span style={{ fontSize: '12px', color: '#DC4444', marginTop: '4px' }}>
          {error}
        </span>
      )}
    </div>
  );
};

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export const SelectInput: React.FC<SelectInputProps> = ({
  label,
  error,
  options,
  placeholder,
  id,
  style,
  ...props
}) => {
  const selectId = id || props.name;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: '14px' }}>
      {label && (
        <label
          htmlFor={selectId}
          style={{
            fontSize: '13px',
            fontWeight: 500,
            color: '#172B4D',
            marginBottom: '4px',
          }}
        >
          {label}
          {props.required && <span style={{ color: '#DC4444', marginLeft: '3px' }}>*</span>}
        </label>
      )}
      <select
        id={selectId}
        {...props}
        style={{
          width: '100%',
          height: '36px',
          padding: '0 12px',
          fontSize: '14px',
          color: '#172B4D',
          backgroundColor: '#FFFFFF',
          border: `1px solid ${error ? '#DC4444' : '#E2E8F0'}`,
          borderRadius: '6px',
          outline: 'none',
          cursor: 'pointer',
          ...style,
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = error ? '#DC4444' : '#2563EB';
          e.currentTarget.style.boxShadow = '0 0 0 1px #2563EB';
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = error ? '#DC4444' : '#E2E8F0';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <span style={{ fontSize: '12px', color: '#DC4444', marginTop: '4px' }}>
          {error}
        </span>
      )}
    </div>
  );
};

export interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({
  label,
  error,
  id,
  rows = 3,
  style,
  ...props
}) => {
  const areaId = id || props.name;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: '14px' }}>
      {label && (
        <label
          htmlFor={areaId}
          style={{
            fontSize: '13px',
            fontWeight: 500,
            color: '#172B4D',
            marginBottom: '4px',
          }}
        >
          {label}
          {props.required && <span style={{ color: '#DC4444', marginLeft: '3px' }}>*</span>}
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        {...props}
        style={{
          width: '100%',
          padding: '8px 12px',
          fontSize: '14px',
          color: '#172B4D',
          backgroundColor: '#FFFFFF',
          border: `1px solid ${error ? '#DC4444' : '#E2E8F0'}`,
          borderRadius: '6px',
          outline: 'none',
          resize: 'vertical',
          fontFamily: 'inherit',
          ...style,
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = error ? '#DC4444' : '#2563EB';
          e.currentTarget.style.boxShadow = '0 0 0 1px #2563EB';
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = error ? '#DC4444' : '#E2E8F0';
          e.currentTarget.style.boxShadow = 'none';
        }}
      />
      {error && (
        <span style={{ fontSize: '12px', color: '#DC4444', marginTop: '4px' }}>
          {error}
        </span>
      )}
    </div>
  );
};

export default Input;
