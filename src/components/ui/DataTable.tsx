import React, { useState, useMemo } from 'react';
import { Search, ArrowUpDown, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { filterBySearch, sortItems, paginate } from '../../utils';
import { TableColumn } from '../../types';

export interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFields?: (keyof T)[];
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  pageSize?: number;
  actions?: (row: T) => React.ReactNode;
  compact?: boolean;
}

export function DataTable<T extends Record<string, any>>({
  columns = [],
  data = [],
  searchable = true,
  searchPlaceholder = 'Search records...',
  searchFields = [],
  onRowClick,
  emptyMessage = 'No records found',
  pageSize = 10,
  actions,
  compact = false,
}: DataTableProps<T>) {
  const safeData = Array.isArray(data) ? data : [];
  const safeColumns = Array.isArray(columns) ? columns : [];

  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<keyof T | string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);

  // Auto-detect search fields if not specified
  const effectiveSearchFields = useMemo(() => {
    if (searchFields && searchFields.length > 0) return searchFields;
    return safeColumns.map((col) => col.key as keyof T);
  }, [safeColumns, searchFields]);

  // Filter
  const filteredData = useMemo(() => {
    return filterBySearch(safeData, searchTerm, effectiveSearchFields);
  }, [safeData, searchTerm, effectiveSearchFields]);

  // Sort
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;
    return sortItems(filteredData, sortKey as keyof T, sortDirection);
  }, [filteredData, sortKey, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    return paginate(sortedData, currentPage, pageSize);
  }, [sortedData, currentPage, pageSize]);

  const handleSort = (key: keyof T | string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const startEntry = sortedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = Math.min(currentPage * pageSize, sortedData.length);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        backgroundColor: '#FFFFFF',
        borderRadius: '8px',
        border: '1px solid #E2E8F0',
        overflow: 'hidden',
      }}
    >
      {/* Search Header */}
      {searchable && (
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#FFFFFF',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '320px',
              display: 'flex',
              alignItems: 'center',
              flex: '1 1 240px',
            }}
          >
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '10px',
                color: '#64748B',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              style={{
                width: '100%',
                height: '32px',
                padding: '0 10px 0 32px',
                fontSize: '13px',
                color: '#172B4D',
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '6px',
                outline: 'none',
              }}
            />
          </div>
          <div style={{ fontSize: '13px', color: '#64748B' }}>
            Total: <strong style={{ color: '#172B4D' }}>{sortedData.length}</strong> records
          </div>
        </div>
      )}

      {/* Table Content */}
      <div className="touch-scroll" style={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  onClick={() => col.sortable !== false && handleSort(col.key)}
                  style={{
                    padding: compact ? '8px 8px' : '10px 16px',
                    fontSize: compact ? '11px' : '12px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: '#64748B',
                    letterSpacing: '0.04em',
                    width: col.width,
                    cursor: col.sortable !== false ? 'pointer' : 'default',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    {col.label}
                    {col.sortable !== false && (
                      <ArrowUpDown
                        size={12}
                        style={{
                          color: sortKey === col.key ? '#2563EB' : '#94A3B8',
                        }}
                      />
                    )}
                  </div>
                </th>
              ))}
              {actions && (
                <th
                  style={{
                    padding: compact ? '8px 8px' : '10px 16px',
                    fontSize: compact ? '11px' : '12px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: '#64748B',
                    letterSpacing: '0.04em',
                    textAlign: 'right',
                    width: compact ? '70px' : '100px',
                  }}
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (actions ? 1 : 0)}
                  style={{
                    padding: '40px 16px',
                    textAlign: 'center',
                    color: '#64748B',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <FileText size={32} style={{ color: '#CBD5E1' }} />
                    <span style={{ fontSize: '14px', fontWeight: 500 }}>{emptyMessage}</span>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIndex) => (
                <tr
                  key={row.id || rowIndex}
                  onClick={() => onRowClick && onRowClick(row)}
                  style={{
                    borderBottom: '1px solid #E2E8F0',
                    cursor: onRowClick ? 'pointer' : 'default',
                    transition: 'background-color 100ms ease',
                    height: compact ? 'auto' : '44px',
                    minHeight: compact ? '36px' : '44px',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#F8FAFC';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  {columns.map((col) => {
                    const value = row[col.key as keyof T];
                    return (
                      <td
                        key={String(col.key)}
                        style={{
                          padding: compact ? '8px 8px' : '10px 16px',
                          fontSize: compact ? '12px' : '13px',
                          color: '#172B4D',
                          whiteSpace: col.whiteSpace || (compact ? 'normal' : 'nowrap'),
                          width: col.width,
                        }}
                      >
                        {col.render ? (
                          (() => {
                            try {
                              return col.render(value, row);
                            } catch (e) {
                              console.error('Column render error:', e);
                              return String(value ?? '—');
                            }
                          })()
                        ) : (
                          (value ?? '—')
                        )}
                      </td>
                    );
                  })}
                  {actions && (
                    <td
                      style={{
                        padding: compact ? '8px 8px' : '10px 16px',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        width: compact ? '70px' : '100px',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {actions(row)}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {sortedData.length > 0 && (
        <div
          style={{
            padding: '10px 16px',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#FAFBFC',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '13px', color: '#64748B' }}>
            Showing <strong>{startEntry}</strong> to <strong>{endEntry}</strong> of{' '}
            <strong>{sortedData.length}</strong> entries
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '4px',
                border: '1px solid #E2E8F0',
                backgroundColor: '#FFFFFF',
                color: currentPage === 1 ? '#CBD5E1' : '#172B4D',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
              }}
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1)
              .filter(
                (p) =>
                  p === 1 ||
                  p === totalPages ||
                  (p >= currentPage - 1 && p <= currentPage + 1)
              )
              .map((pageNum, idx, arr) => (
                <React.Fragment key={pageNum}>
                  {idx > 0 && arr[idx - 1] !== pageNum - 1 && (
                    <span style={{ padding: '0 4px', color: '#94A3B8', fontSize: '12px' }}>…</span>
                  )}
                  <button
                    onClick={() => setCurrentPage(pageNum)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: '28px',
                      height: '28px',
                      padding: '0 6px',
                      borderRadius: '4px',
                      fontSize: '13px',
                      fontWeight: currentPage === pageNum ? 600 : 400,
                      border:
                        currentPage === pageNum ? '1px solid #2563EB' : '1px solid #E2E8F0',
                      backgroundColor: currentPage === pageNum ? '#2563EB' : '#FFFFFF',
                      color: currentPage === pageNum ? '#FFFFFF' : '#172B4D',
                      cursor: 'pointer',
                    }}
                  >
                    {pageNum}
                  </button>
                </React.Fragment>
              ))}
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '4px',
                border: '1px solid #E2E8F0',
                backgroundColor: '#FFFFFF',
                color: currentPage === totalPages ? '#CBD5E1' : '#172B4D',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
              }}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
