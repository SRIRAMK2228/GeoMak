import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calculator as CalcIcon,
  Plus,
  Trash2,
  Copy,
  Download,
  RotateCcw,
  CheckCircle2,
  FileText,
  Percent,
  History,
  Delete,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Card, KPICard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input, SelectInput } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/Modal';
import { loadFromStorage, saveToStorage } from '../../utils/storage';
import { CalculatorItem } from '../../types';

// =============================================================================
// DOCUMENT TYPES FOR OFFICE ADMINISTRATION
// =============================================================================
export const DOCUMENT_TYPES = [
  'Civil Defence certificate',
  'Emirates ID',
  'Establishment card',
  'Fire safety AMC',
  'Health insurance',
  'ILOE',
  'Labour card / work permit',
  'Other',
  'Passport',
  'Tenancy / Tawtheeq',
  'Trade license',
  'Visa',
];

export const mapDocToCategory = (doc: string): string => {
  switch (doc) {
    case 'Visa':
    case 'Labour card / work permit':
    case 'Passport':
      return 'Visa & Immigration';
    case 'Emirates ID':
      return 'Medical & Biometrics';
    case 'Trade license':
    case 'Establishment card':
      return 'Government Fee';
    case 'Health insurance':
    case 'ILOE':
      return 'Insurance';
    case 'Civil Defence certificate':
    case 'Fire safety AMC':
    case 'Tenancy / Tawtheeq':
      return 'Legal & Attestation';
    default:
      return 'General Expense';
  }
};

// =============================================================================
// INITIAL PRESETS FOR ITEMIZED LIST CALCULATOR
// =============================================================================
const INITIAL_ITEMS: CalculatorItem[] = [
  {
    id: '1',
    description: 'MoHRE Work Permit Application Fee',
    category: 'Government Fee',
    quantity: 1,
    unitPrice: 250,
    applyVat: false,
    notes: 'Standard mainland MoHRE submission',
  },
  {
    id: '2',
    description: 'GDRFA Residence Visa Stamping & Issuance',
    category: 'Government Fee',
    quantity: 1,
    unitPrice: 650,
    applyVat: false,
    notes: '2-Year corporate employment visa',
  },
  {
    id: '3',
    description: 'DHA Medical Fitness Screening (Standard)',
    category: 'Medical & Biometrics',
    quantity: 1,
    unitPrice: 320,
    applyVat: false,
    notes: 'Blood test and chest X-ray',
  },
  {
    id: '4',
    description: 'Federal Authority Emirates ID Card (2-Year)',
    category: 'Government Fee',
    quantity: 1,
    unitPrice: 270,
    applyVat: false,
    notes: 'ICP digital biometric card',
  },
  {
    id: '5',
    description: 'PRO Documentation & Typist Service Charges',
    category: 'PRO Service',
    quantity: 1,
    unitPrice: 350,
    applyVat: true,
    notes: 'Typing and submission service',
  },
];

interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  timestamp: string;
}

export const CalculatorPage: React.FC = () => {
  // Mode switcher: 'standard' or 'list' (Itemized Ledger)
  const [activeMode, setActiveMode] = useState<'standard' | 'list'>('standard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // ===========================================================================
  // 1. STANDARD CALCULATOR STATE & LOGIC
  // ===========================================================================
  const [displayValue, setDisplayValue] = useState<string>('0');
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [operation, setOperation] = useState<string | null>(null);
  const [overwrite, setOverwrite] = useState<boolean>(true);
  const [expression, setExpression] = useState<string>('');
  const [memoryList, setMemoryList] = useState<number[]>(() =>
    loadFromStorage<number[]>('prodesk_calc_memory', [])
  );
  const [historyList, setHistoryList] = useState<HistoryEntry[]>(() =>
    loadFromStorage<HistoryEntry[]>('prodesk_calc_history', [])
  );

  useEffect(() => {
    saveToStorage('prodesk_calc_memory', memoryList);
  }, [memoryList]);

  useEffect(() => {
    saveToStorage('prodesk_calc_history', historyList);
  }, [historyList]);

  const hasMemory = memoryList.length > 0;

  // Formatting display number with commas
  const formattedDisplay = useMemo(() => {
    if (displayValue === 'Cannot divide by zero' || displayValue === 'Invalid input') {
      return displayValue;
    }
    const parts = displayValue.split('.');
    const integerPart = parts[0];
    const decimalPart = parts.length > 1 ? '.' + parts[1] : '';

    if (integerPart === '-' || integerPart === '') return displayValue;

    try {
      const num = BigInt(integerPart);
      return num.toLocaleString('en-US') + decimalPart;
    } catch {
      return displayValue;
    }
  }, [displayValue]);

  // Digits 0-9
  const handleDigit = useCallback(
    (digit: string) => {
      if (displayValue === 'Cannot divide by zero' || displayValue === 'Invalid input') {
        setDisplayValue(digit);
        setOverwrite(false);
        return;
      }

      if (overwrite) {
        setDisplayValue(digit);
        setOverwrite(false);
      } else {
        if (displayValue === '0' && digit !== '.') {
          setDisplayValue(digit);
        } else {
          if (displayValue.length < 16) {
            setDisplayValue(displayValue + digit);
          }
        }
      }
    },
    [displayValue, overwrite]
  );

  // Decimal Point
  const handleDecimal = useCallback(() => {
    if (displayValue === 'Cannot divide by zero' || displayValue === 'Invalid input') {
      setDisplayValue('0.');
      setOverwrite(false);
      return;
    }

    if (overwrite) {
      setDisplayValue('0.');
      setOverwrite(false);
    } else if (!displayValue.includes('.')) {
      setDisplayValue(displayValue + '.');
    }
  }, [displayValue, overwrite]);

  // Perform binary operation
  const calculateResult = (a: number, b: number, op: string): number | string => {
    switch (op) {
      case '+':
        return a + b;
      case '−':
      case '-':
        return a - b;
      case '×':
      case '*':
        return a * b;
      case '÷':
      case '/':
        if (b === 0) return 'Cannot divide by zero';
        return a / b;
      default:
        return b;
    }
  };

  // Set Operation (+, -, *, /)
  const handleOperation = useCallback(
    (op: string) => {
      const current = parseFloat(displayValue);
      if (isNaN(current)) return;

      if (prevValue === null) {
        setPrevValue(current);
        setOperation(op);
        setExpression(`${displayValue} ${op}`);
        setOverwrite(true);
      } else if (operation) {
        if (overwrite) {
          setOperation(op);
          setExpression(`${prevValue} ${op}`);
        } else {
          const res = calculateResult(prevValue, current, operation);
          if (typeof res === 'string') {
            setDisplayValue(res);
            setPrevValue(null);
            setOperation(null);
            setExpression('');
            setOverwrite(true);
          } else {
            const formattedRes = parseFloat(res.toFixed(10)).toString();
            setDisplayValue(formattedRes);
            setPrevValue(res);
            setOperation(op);
            setExpression(`${formattedRes} ${op}`);
            setOverwrite(true);
          }
        }
      }
    },
    [displayValue, prevValue, operation, overwrite]
  );

  // Equals (=)
  const handleEquals = useCallback(() => {
    if (prevValue === null || !operation) return;
    const current = parseFloat(displayValue);
    if (isNaN(current)) return;

    const fullExp = `${expression} ${displayValue} =`;
    const res = calculateResult(prevValue, current, operation);

    if (typeof res === 'string') {
      setDisplayValue(res);
      setExpression(fullExp);
      setPrevValue(null);
      setOperation(null);
      setOverwrite(true);
    } else {
      const finalStr = parseFloat(res.toFixed(10)).toString();
      setDisplayValue(finalStr);
      setExpression(fullExp);

      // Add to calculation history
      const entry: HistoryEntry = {
        id: String(Date.now()),
        expression: fullExp,
        result: finalStr,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setHistoryList((prev) => [entry, ...prev.slice(0, 24)]);

      setPrevValue(null);
      setOperation(null);
      setOverwrite(true);
    }
  }, [prevValue, operation, displayValue, expression]);

  // Negate (+/-)
  const handleNegate = () => {
    if (displayValue === '0' || displayValue === 'Cannot divide by zero') return;
    if (displayValue.startsWith('-')) {
      setDisplayValue(displayValue.substring(1));
    } else {
      setDisplayValue('-' + displayValue);
    }
  };

  // Percentage (%)
  const handlePercent = () => {
    const val = parseFloat(displayValue);
    if (isNaN(val)) return;
    let res = 0;
    if (prevValue !== null) {
      res = (prevValue * val) / 100;
    } else {
      res = val / 100;
    }
    setDisplayValue(parseFloat(res.toFixed(10)).toString());
    setOverwrite(true);
  };

  // Reciprocal (1/x)
  const handleReciprocal = () => {
    const val = parseFloat(displayValue);
    if (isNaN(val) || val === 0) {
      setDisplayValue('Cannot divide by zero');
      setOverwrite(true);
      return;
    }
    const res = 1 / val;
    setExpression(`1/(${displayValue})`);
    setDisplayValue(parseFloat(res.toFixed(10)).toString());
    setOverwrite(true);
  };

  // Square (x²)
  const handleSquare = () => {
    const val = parseFloat(displayValue);
    if (isNaN(val)) return;
    const res = val * val;
    setExpression(`sqr(${displayValue})`);
    setDisplayValue(parseFloat(res.toFixed(10)).toString());
    setOverwrite(true);
  };

  // Square Root (√x)
  const handleSquareRoot = () => {
    const val = parseFloat(displayValue);
    if (isNaN(val) || val < 0) {
      setDisplayValue('Invalid input');
      setOverwrite(true);
      return;
    }
    const res = Math.sqrt(val);
    setExpression(`√(${displayValue})`);
    setDisplayValue(parseFloat(res.toFixed(10)).toString());
    setOverwrite(true);
  };

  // Clear Entry (CE)
  const handleClearEntry = () => {
    setDisplayValue('0');
    setOverwrite(true);
  };

  // Clear All (C)
  const handleClearAll = () => {
    setDisplayValue('0');
    setPrevValue(null);
    setOperation(null);
    setExpression('');
    setOverwrite(true);
  };

  // Backspace (⌫)
  const handleBackspace = () => {
    if (overwrite || displayValue === 'Cannot divide by zero' || displayValue === 'Invalid input') {
      setDisplayValue('0');
      setOverwrite(true);
      return;
    }
    if (displayValue.length > 1) {
      const next = displayValue.slice(0, -1);
      setDisplayValue(next === '-' ? '0' : next);
    } else {
      setDisplayValue('0');
      setOverwrite(true);
    }
  };

  // Memory functions
  const handleMemoryStore = () => {
    const val = parseFloat(displayValue);
    if (!isNaN(val)) {
      setMemoryList([val, ...memoryList]);
      setOverwrite(true);
      showToast(`Saved AED ${val.toFixed(2)} to memory`);
    }
  };

  const handleMemoryRecall = () => {
    if (memoryList.length > 0) {
      setDisplayValue(String(memoryList[0]));
      setOverwrite(true);
    }
  };

  const handleMemoryClear = () => {
    setMemoryList([]);
    showToast('Memory cleared');
  };

  const handleMemoryAdd = () => {
    const val = parseFloat(displayValue);
    if (!isNaN(val)) {
      if (memoryList.length > 0) {
        setMemoryList([memoryList[0] + val, ...memoryList.slice(1)]);
      } else {
        setMemoryList([val]);
      }
      setOverwrite(true);
      showToast(`Added to memory: +${val.toFixed(2)}`);
    }
  };

  const handleMemorySubtract = () => {
    const val = parseFloat(displayValue);
    if (!isNaN(val)) {
      if (memoryList.length > 0) {
        setMemoryList([memoryList[0] - val, ...memoryList.slice(1)]);
      } else {
        setMemoryList([-val]);
      }
      setOverwrite(true);
      showToast(`Subtracted from memory: -${val.toFixed(2)}`);
    }
  };

  // Keyboard navigation for calculator
  useEffect(() => {
    if (activeMode !== 'standard') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperation('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperation('−');
      } else if (e.key === '*') {
        e.preventDefault();
        handleOperation('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperation('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClearAll();
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMode, handleDigit, handleDecimal, handleOperation, handleEquals]);

  // Copy display value to clipboard
  const handleCopyDisplay = () => {
    navigator.clipboard.writeText(displayValue);
    showToast(`Copied AED ${formattedDisplay} to clipboard!`);
  };

  // Transfer calculated value directly to Itemized Ledger
  const handleTransferToLedger = (valStr: string = displayValue) => {
    const val = parseFloat(valStr);
    if (isNaN(val) || val <= 0) {
      alert('Please calculate a valid positive amount first.');
      return;
    }
    const created: CalculatorItem = {
      id: String(Date.now()),
      description: `Calculated Office Fee (${val.toFixed(2)} AED)`,
      category: 'General Expense',
      quantity: 1,
      unitPrice: val,
      applyVat: false,
      notes: 'Transferred from Standard Calculator',
    };
    setItems((prev) => [created, ...prev]);
    setActiveMode('list');
    showToast(`Transferred AED ${val.toFixed(2)} to Itemized Fee Ledger!`);
  };

  // ===========================================================================
  // 2. TAB 2: ITEMIZED LIST CALCULATOR STATE & LOGIC
  // ===========================================================================
  const [items, setItems] = useState<CalculatorItem[]>(() =>
    loadFromStorage<CalculatorItem[]>('prodesk_calculator_list', INITIAL_ITEMS)
  );
  const [deleteTargetItem, setDeleteTargetItem] = useState<CalculatorItem | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  useEffect(() => {
    saveToStorage('prodesk_calculator_list', items);
  }, [items]);

  const [selectedCalcDoc, setSelectedCalcDoc] = useState('');
  const [customCalcDoc, setCustomCalcDoc] = useState('');

  const [newItem, setNewItem] = useState({
    description: '',
    category: 'Government Fee',
    quantity: 1,
    unitPrice: '',
    applyVat: false,
    notes: '',
  });

  const totals = useMemo(() => {
    let subtotal = 0;
    let vatTotal = 0;

    items.forEach((item) => {
      const lineSubtotal = item.quantity * item.unitPrice;
      subtotal += lineSubtotal;
      if (item.applyVat) {
        vatTotal += lineSubtotal * 0.05;
      }
    });

    return {
      subtotal,
      vatTotal,
      grandTotal: subtotal + vatTotal,
      itemCount: items.length,
      unitsCount: items.reduce((acc, i) => acc + i.quantity, 0),
    };
  }, [items]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const finalDescription =
      (selectedCalcDoc === 'Other' ? customCalcDoc.trim() : selectedCalcDoc) || newItem.description.trim();
    if (!finalDescription || !newItem.unitPrice) {
      alert('Please select an item name and enter a unit rate.');
      return;
    }

    const created: CalculatorItem = {
      id: String(Date.now()),
      description: finalDescription,
      category: mapDocToCategory(finalDescription),
      quantity: Number(newItem.quantity) > 0 ? Number(newItem.quantity) : 1,
      unitPrice: Number(newItem.unitPrice) || 0,
      applyVat: newItem.applyVat,
      notes: newItem.notes.trim() || undefined,
    };

    setItems([created, ...items]);
    setSelectedCalcDoc('');
    setCustomCalcDoc('');
    setNewItem({
      description: '',
      category: 'Government Fee',
      quantity: 1,
      unitPrice: '',
      applyVat: false,
      notes: '',
    });
    showToast(`Added "${created.description}" to ledger`);
  };

  const handleDeleteItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id));
    showToast('Removed item from ledger');
  };

  const handleUpdateItem = (id: string, field: keyof CalculatorItem, val: any) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          return { ...item, [field]: val };
        }
        return item;
      })
    );
  };

  const handleClearList = () => {
    setIsClearConfirmOpen(true);
  };

  const handleCopySummary = () => {
    if (items.length === 0) return;
    const text = [
      `GeoMak - Itemized Expenses Summary`,
      `Date: ${new Date().toLocaleDateString('en-GB')}`,
      `========================================`,
      ...items.map(
        (i, idx) =>
          `${idx + 1}. ${i.description}\n   Qty: ${i.quantity} × AED ${i.unitPrice.toFixed(
            2
          )} ${i.applyVat ? '(+5% VAT)' : ''} = AED ${(
            i.quantity *
            i.unitPrice *
            (i.applyVat ? 1.05 : 1)
          ).toFixed(2)}`
      ),
      `----------------------------------------`,
      `Subtotal:    AED ${totals.subtotal.toFixed(2)}`,
      `5% VAT:      AED ${totals.vatTotal.toFixed(2)}`,
      `GRAND TOTAL: AED ${totals.grandTotal.toFixed(2)}`,
      `========================================`,
    ].join('\n');

    navigator.clipboard.writeText(text);
    showToast('Summary copied to clipboard!');
  };

  const handleExportCSV = () => {
    // Sanitize string cells against CSV Formula Injection (=, +, -, @, \t, \r)
    const sanitizeCsvCell = (raw: string): string => {
      const escaped = String(raw || '').replace(/"/g, '""');
      const trimmedLeft = escaped.trimStart();
      if (trimmedLeft && /^[=+\-@\t\r]/.test(trimmedLeft)) {
        return `"'${escaped}"`;
      }
      return `"${escaped}"`;
    };

    const headers = ['Description', 'Quantity', 'Unit Price (AED)', '5% VAT', 'Total (AED)'];
    const rows = items.map((i) => [
      sanitizeCsvCell(i.description),
      i.quantity,
      i.unitPrice.toFixed(2),
      i.applyVat ? 'Yes (5%)' : 'No',
      (i.quantity * i.unitPrice * (i.applyVat ? 1.05 : 1)).toFixed(2),
    ]);

    rows.push([]);
    rows.push(['Subtotal', '', '', '', '', totals.subtotal.toFixed(2)]);
    rows.push(['VAT Total (5%)', '', '', '', '', totals.vatTotal.toFixed(2)]);
    rows.push(['Grand Total', '', '', '', '', totals.grandTotal.toFixed(2)]);

    const csvBody = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `geomak_fee_calculation_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported CSV file');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* ===================================================================== */}
      {/* TOP HEADER & STYLISH MODE SWITCHER                                   */}
      {/* ===================================================================== */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Elegant Pill Switcher */}
          <div
            style={{
              display: 'flex',
              backgroundColor: '#E2E8F0',
              borderRadius: '8px',
              padding: '3px',
              gap: '3px',
              border: '1px solid #CBD5E1',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveMode('standard')}
              style={{
                padding: '7px 18px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: activeMode === 'standard' ? '#FFFFFF' : 'transparent',
                color: activeMode === 'standard' ? '#172B4D' : '#64748B',
                fontWeight: activeMode === 'standard' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: activeMode === 'standard' ? '0 2px 4px rgba(0,0,0,0.06)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 150ms ease',
              }}
            >
              <CalcIcon size={15} style={{ color: activeMode === 'standard' ? '#2563EB' : '#64748B' }} />
              Standard Calculator
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('list')}
              style={{
                padding: '7px 18px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: activeMode === 'list' ? '#FFFFFF' : 'transparent',
                color: activeMode === 'list' ? '#172B4D' : '#64748B',
                fontWeight: activeMode === 'list' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: activeMode === 'list' ? '0 2px 4px rgba(0,0,0,0.06)' : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 150ms ease',
              }}
            >
              <FileText size={15} style={{ color: activeMode === 'list' ? '#2563EB' : '#64748B' }} />
              Itemized Fee Ledger ({items.length})
            </button>
          </div>
        </div>

        {/* Global Toast */}
        {toastMessage && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              backgroundColor: '#ECFDF5',
              border: '1px solid #10B981',
              borderRadius: '6px',
              color: '#16845B',
              fontSize: '13px',
              fontWeight: 500,
            }}
          >
            <CheckCircle2 size={16} /> {toastMessage}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 1. STYLISH STANDARD CALCULATOR VIEW                                  */}
      {/* ===================================================================== */}
      {activeMode === 'standard' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Main Calculator Unit */}
          <div
            style={{
              maxWidth: '430px',
              width: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #E2E8F0',
              boxShadow: '0 8px 30px rgba(15, 23, 42, 0.08)',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* Top Bar of Calculator */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CalcIcon size={17} />
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#172B4D' }}>Standard Calculator</div>
                  <div style={{ fontSize: '11px', color: '#64748B' }}>Fast arithmetic & office fee computation</div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  title="Copy formatted value"
                  onClick={handleCopyDisplay}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    color: '#475569',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <Copy size={13} /> Copy
                </button>
                <button
                  type="button"
                  title="Transfer this value to Itemized Fee Ledger"
                  onClick={() => handleTransferToLedger(displayValue)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#2563EB',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(37,99,235,0.25)',
                  }}
                >
                  <Plus size={13} /> Add to Ledger
                </button>
              </div>
            </div>

            {/* Premium Slate-900 High Contrast Display Screen */}
            <div
              style={{
                backgroundColor: '#0F172A',
                borderRadius: '12px',
                padding: '16px 20px',
                border: '1px solid #1E293B',
                boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.4)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '94px',
              }}
            >
              {/* Running Expression */}
              <div
                style={{
                  fontSize: '13px',
                  color: '#94A3B8',
                  minHeight: '18px',
                  textAlign: 'right',
                  fontFamily: 'monospace',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {expression || ' '}
              </div>

              {/* Primary Number Display */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#38BDF8',
                    backgroundColor: 'rgba(56, 189, 248, 0.12)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    letterSpacing: '0.5px',
                  }}
                >
                  AED
                </span>
                <span
                  style={{
                    fontSize: displayValue.length > 11 ? '24px' : '34px',
                    fontWeight: 700,
                    color: '#F8FAFC',
                    fontFamily: 'monospace',
                    letterSpacing: '-0.5px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    textAlign: 'right',
                  }}
                >
                  {formattedDisplay}
                </span>
              </div>
            </div>

            {/* Memory Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '4px',
                padding: '2px 0',
              }}
            >
              {[
                { label: 'MC', action: handleMemoryClear, disabled: !hasMemory },
                { label: 'MR', action: handleMemoryRecall, disabled: !hasMemory },
                { label: 'M+', action: handleMemoryAdd, disabled: false },
                { label: 'M-', action: handleMemorySubtract, disabled: false },
                { label: 'MS', action: handleMemoryStore, disabled: false },
              ].map((mem) => (
                <button
                  key={mem.label}
                  type="button"
                  onClick={mem.action}
                  disabled={mem.disabled}
                  style={{
                    flex: 1,
                    padding: '5px 0',
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: mem.disabled ? '#F8FAFC' : '#F1F5F9',
                    color: mem.disabled ? '#94A3B8' : '#334155',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: mem.disabled ? 'not-allowed' : 'pointer',
                    transition: 'all 120ms ease',
                  }}
                >
                  {mem.label}
                </button>
              ))}
            </div>

            {/* Ergonomic 4x6 Modern Keypad Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '8px',
              }}
            >
              {/* Row 1: Function Keys */}
              <button type="button" onClick={handlePercent} style={styleSpecialKey}>
                %
              </button>
              <button type="button" onClick={handleClearEntry} style={styleClearKey}>
                CE
              </button>
              <button type="button" onClick={handleClearAll} style={styleClearKey}>
                C
              </button>
              <button type="button" onClick={handleBackspace} style={styleClearKey} title="Backspace (⌫)">
                <Delete size={17} style={{ strokeWidth: 2 }} />
              </button>

              {/* Row 2: Powers & Division */}
              <button type="button" onClick={handleReciprocal} style={styleSpecialKey} title="Reciprocal (1/x)">
                1/x
              </button>
              <button type="button" onClick={handleSquare} style={styleSpecialKey} title="Square (x²)">
                x²
              </button>
              <button type="button" onClick={handleSquareRoot} style={styleSpecialKey} title="Square Root (√x)">
                √x
              </button>
              <button type="button" onClick={() => handleOperation('÷')} style={styleOperatorKey}>
                ÷
              </button>

              {/* Row 3: 7 8 9 × */}
              <button type="button" onClick={() => handleDigit('7')} style={styleNumberKey}>
                7
              </button>
              <button type="button" onClick={() => handleDigit('8')} style={styleNumberKey}>
                8
              </button>
              <button type="button" onClick={() => handleDigit('9')} style={styleNumberKey}>
                9
              </button>
              <button type="button" onClick={() => handleOperation('×')} style={styleOperatorKey}>
                ×
              </button>

              {/* Row 4: 4 5 6 − */}
              <button type="button" onClick={() => handleDigit('4')} style={styleNumberKey}>
                4
              </button>
              <button type="button" onClick={() => handleDigit('5')} style={styleNumberKey}>
                5
              </button>
              <button type="button" onClick={() => handleDigit('6')} style={styleNumberKey}>
                6
              </button>
              <button type="button" onClick={() => handleOperation('−')} style={styleOperatorKey}>
                −
              </button>

              {/* Row 5: 1 2 3 + */}
              <button type="button" onClick={() => handleDigit('1')} style={styleNumberKey}>
                1
              </button>
              <button type="button" onClick={() => handleDigit('2')} style={styleNumberKey}>
                2
              </button>
              <button type="button" onClick={() => handleDigit('3')} style={styleNumberKey}>
                3
              </button>
              <button type="button" onClick={() => handleOperation('+')} style={styleOperatorKey}>
                +
              </button>

              {/* Row 6: ± 0 . = */}
              <button type="button" onClick={handleNegate} style={styleSpecialKey}>
                ±
              </button>
              <button type="button" onClick={() => handleDigit('0')} style={styleNumberKey}>
                0
              </button>
              <button type="button" onClick={handleDecimal} style={styleNumberKey}>
                .
              </button>
              <button type="button" onClick={handleEquals} style={styleEqualsKey}>
                =
              </button>
            </div>
          </div>

          {/* Right Side: Calculation History */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Real-time Calculation History */}
            <Card
              title={`Calculation History (${historyList.length})`}
              subtitle="Recent math logs with 1-click ledger transfer"
            >
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setHistoryList([]);
                    showToast('Calculation history cleared');
                  }}
                  disabled={historyList.length === 0}
                >
                  <RotateCcw size={12} style={{ marginRight: '4px' }} /> Clear History
                </Button>
              </div>

              {historyList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 16px', color: '#94A3B8' }}>
                  <History size={36} style={{ color: '#CBD5E1', marginBottom: '8px' }} />
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#64748B' }}>No calculation history yet</div>
                  <div style={{ fontSize: '12px', marginTop: '2px' }}>
                    Equations and totals calculated above will automatically appear here.
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    maxHeight: '340px',
                    overflowY: 'auto',
                    paddingRight: '4px',
                  }}
                >
                  {historyList.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        backgroundColor: '#F8FAFC',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                      }}
                    >
                      <div
                        style={{ cursor: 'pointer', flex: 1 }}
                        onClick={() => {
                          setDisplayValue(item.result);
                          setOverwrite(true);
                          showToast(`Reloaded result: AED ${item.result}`);
                        }}
                      >
                        <div style={{ fontSize: '12px', color: '#64748B', fontFamily: 'monospace' }}>
                          {item.expression}
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#172B4D', fontFamily: 'monospace' }}>
                          = AED {parseFloat(item.result).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleTransferToLedger(item.result)}
                          title="Transfer this result to Itemized Fee Ledger"
                          style={{
                            padding: '5px 9px',
                            borderRadius: '5px',
                            border: '1px solid #BFDBFE',
                            backgroundColor: '#EFF6FF',
                            color: '#2563EB',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Plus size={12} /> Add to Ledger
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. ITEMIZED LIST CALCULATOR / EXPENSE LEDGER                          */}
      {/* ===================================================================== */}
      {activeMode === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Top KPI Cards for Live Running Totals */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '16px',
            }}
          >
            <KPICard
              title="Calculated Subtotal"
              value={`AED ${totals.subtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              icon={<FileText size={20} />}
              color="blue"
            />
            <KPICard
              title="Standard VAT (5%)"
              value={`AED ${totals.vatTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              icon={<Percent size={20} />}
              color="amber"
            />
            <KPICard
              title="Grand Total Amount"
              value={`AED ${totals.grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              icon={<CalcIcon size={20} />}
              color="green"
            />
          </div>

          {/* Quick Actions Bar */}
          <Card padding="sm">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#172B4D' }}>
                Itemized Expenses & Government Fees Ledger ({items.length} items)
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button variant="secondary" size="sm" onClick={handleCopySummary} disabled={items.length === 0}>
                  <Copy size={14} style={{ marginRight: '6px' }} /> Copy Summary
                </Button>
                <Button variant="secondary" size="sm" onClick={handleExportCSV} disabled={items.length === 0}>
                  <Download size={14} style={{ marginRight: '6px' }} /> Export CSV
                </Button>
                <Button variant="danger" size="sm" onClick={handleClearList} disabled={items.length === 0}>
                  <RotateCcw size={14} style={{ marginRight: '6px' }} /> Clear List
                </Button>
              </div>
            </div>
          </Card>

          {/* Add New Line Item Form */}
          <Card title="Add Line Item to Ledger" subtitle="Select item name, unit rate and quantity">
            <form onSubmit={handleAddItem}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '14px',
                  alignItems: 'flex-end',
                }}
              >
                <div style={{ gridColumn: '1 / -1' }}>
                  <SelectInput
                    label="Item Name"
                    required
                    value={selectedCalcDoc}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedCalcDoc(val);
                      if (val !== 'Other') {
                        setNewItem((prev) => ({
                          ...prev,
                          description: val,
                          category: mapDocToCategory(val),
                        }));
                      } else {
                        setNewItem((prev) => ({
                          ...prev,
                          description: customCalcDoc,
                          category: 'General Expense',
                        }));
                      }
                    }}
                    options={[
                      { value: '', label: 'Select Document / Item Type' },
                      ...DOCUMENT_TYPES.map((doc) => ({ value: doc, label: doc })),
                    ]}
                  />
                  {selectedCalcDoc === 'Other' && (
                    <div style={{ marginTop: '8px' }}>
                      <Input
                        label="Specify Custom Item Name"
                        required
                        value={customCalcDoc}
                        onChange={(e) => {
                          setCustomCalcDoc(e.target.value);
                          setNewItem((prev) => ({ ...prev, description: e.target.value }));
                        }}
                        placeholder="Enter item / document name"
                      />
                    </div>
                  )}
                </div>

                <Input
                  label="Unit Price (AED)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={newItem.unitPrice}
                  onChange={(e) => setNewItem({ ...newItem, unitPrice: e.target.value })}
                  required
                />

                <Input
                  label="Quantity"
                  type="number"
                  min="1"
                  value={String(newItem.quantity)}
                  onChange={(e) => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 1 })}
                  required
                />

                <div style={{ display: 'flex', alignItems: 'center', height: '38px', marginBottom: '2px' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '13px',
                      color: '#172B4D',
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={newItem.applyVat}
                      onChange={(e) => setNewItem({ ...newItem, applyVat: e.target.checked })}
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    Apply 5% VAT
                  </label>
                </div>

                <div>
                  <Button variant="primary" type="submit" style={{ width: '100%', height: '38px' }}>
                    <Plus size={16} style={{ marginRight: '6px' }} /> Add to Ledger
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          {/* Interactive Calculator Ledger Table */}
          <Card
            title={`Active Calculation Ledger (${items.length} Items)`}
            subtitle="Live recalculation with unit quantity, rate, tax and subtotal"
          >
            {items.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748B' }}>
                <CalcIcon size={42} style={{ color: '#94A3B8', marginBottom: '12px' }} />
                <div style={{ fontSize: '15px', fontWeight: 600, color: '#172B4D' }}>Calculator list is empty</div>
                <div style={{ fontSize: '13px', marginTop: '4px' }}>
                  Add your first item above or transfer results from the Standard Calculator.
                </div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: 600 }}>
                      <th style={{ padding: '10px 12px', width: '32px' }}>#</th>
                      <th style={{ padding: '10px 12px' }}>Items Name</th>
                      <th style={{ padding: '10px 12px', width: '100px', textAlign: 'right' }}>Qty</th>
                      <th style={{ padding: '10px 12px', width: '130px', textAlign: 'right' }}>Unit Rate (AED)</th>
                      <th style={{ padding: '10px 12px', width: '90px', textAlign: 'center' }}>5% VAT</th>
                      <th style={{ padding: '10px 12px', width: '140px', textAlign: 'right' }}>Line Total (AED)</th>
                      <th style={{ padding: '10px 12px', width: '50px', textAlign: 'center' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const lineBase = item.quantity * item.unitPrice;
                      const lineVat = item.applyVat ? lineBase * 0.05 : 0;
                      const lineTotal = lineBase + lineVat;

                      return (
                        <tr
                          key={item.id}
                          style={{
                            borderBottom: '1px solid #F1F5F9',
                            backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA',
                          }}
                        >
                          <td style={{ padding: '10px 12px', color: '#94A3B8', fontSize: '12px' }}>{idx + 1}</td>
                          <td style={{ padding: '10px 12px', fontWeight: 600, color: '#172B4D' }}>
                            {item.description}
                            {item.notes && (
                              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 400 }}>{item.notes}</div>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                            <input
                              type="number"
                              value={item.quantity}
                              readOnly
                              disabled
                              title="Quantity cannot be edited in the ledger table"
                              style={{
                                width: '54px',
                                textAlign: 'right',
                                padding: '4px 6px',
                                border: '1px solid #E2E8F0',
                                borderRadius: '4px',
                                fontSize: '13px',
                                backgroundColor: '#F8FAFC',
                                color: '#475569',
                                cursor: 'not-allowed',
                                fontWeight: 600,
                              }}
                            />
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                            <input
                              type="number"
                              value={item.unitPrice}
                              readOnly
                              disabled
                              title="Unit Rate cannot be edited in the ledger table"
                              style={{
                                width: '90px',
                                textAlign: 'right',
                                padding: '4px 6px',
                                border: '1px solid #E2E8F0',
                                borderRadius: '4px',
                                fontSize: '13px',
                                fontFamily: 'monospace',
                                backgroundColor: '#F8FAFC',
                                color: '#475569',
                                cursor: 'not-allowed',
                                fontWeight: 600,
                              }}
                            />
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={item.applyVat}
                              onChange={(e) => handleUpdateItem(item.id, 'applyVat', e.target.checked)}
                              style={{ cursor: 'pointer' }}
                            />
                          </td>
                          <td
                            style={{
                              padding: '10px 12px',
                              textAlign: 'right',
                              fontWeight: 600,
                              color: '#172B4D',
                              fontFamily: 'monospace',
                            }}
                          >
                            AED {lineTotal.toFixed(2)}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <button
                              type="button"
                              title="Delete row"
                              onClick={() => setDeleteTargetItem(item)}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                color: '#EF4444',
                                padding: '4px',
                                borderRadius: '4px',
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ backgroundColor: '#F8FAFC', borderTop: '2px solid #E2E8F0' }}>
                      <td colSpan={6} style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#64748B' }}>
                        Subtotal ({totals.itemCount} items, {totals.unitsCount} units):
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: '#172B4D', fontFamily: 'monospace' }}>
                        AED {totals.subtotal.toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                    <tr style={{ backgroundColor: '#F8FAFC' }}>
                      <td colSpan={6} style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600, color: '#D97706' }}>
                        Total 5% VAT:
                      </td>
                      <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600, color: '#D97706', fontFamily: 'monospace' }}>
                        AED {totals.vatTotal.toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                    <tr style={{ backgroundColor: '#F0F9FF', borderTop: '1px solid #BAE6FD' }}>
                      <td colSpan={6} style={{ padding: '12px 12px', textAlign: 'right', fontWeight: 700, fontSize: '15px', color: '#172B4D' }}>
                        GRAND TOTAL (AED):
                      </td>
                      <td style={{ padding: '12px 12px', textAlign: 'right', fontWeight: 700, fontSize: '16px', color: '#2563EB', fontFamily: 'monospace' }}>
                        AED {totals.grandTotal.toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Delete Item Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetItem)}
        onClose={() => setDeleteTargetItem(null)}
        onConfirm={() => {
          if (deleteTargetItem) {
            handleDeleteItem(deleteTargetItem.id);
            setDeleteTargetItem(null);
          }
        }}
        title="Confirm Item Deletion"
        message={`Are you sure you want to remove "${deleteTargetItem?.description}" from the fee ledger?`}
        confirmText="Remove Item"
        variant="danger"
      />

      {/* Clear List Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        onConfirm={() => {
          setItems([]);
          setIsClearConfirmOpen(false);
          showToast('Calculator list cleared');
        }}
        title="Confirm Clear Ledger"
        message="Are you sure you want to clear all calculation items from the active list? This cannot be undone."
        confirmText="Clear All Items"
        variant="danger"
      />
    </div>
  );
};

// =============================================================================
// STYLISH BUTTON DESIGNS FOR STANDARD CALCULATOR
// =============================================================================
const styleNumberKey: React.CSSProperties = {
  height: '50px',
  borderRadius: '10px',
  backgroundColor: '#FFFFFF',
  color: '#0F172A',
  fontSize: '18px',
  fontWeight: 600,
  border: '1px solid #E2E8F0',
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 120ms ease',
};

const styleOperatorKey: React.CSSProperties = {
  height: '50px',
  borderRadius: '10px',
  backgroundColor: '#EFF6FF',
  color: '#2563EB',
  fontSize: '20px',
  fontWeight: 700,
  border: '1px solid #BFDBFE',
  boxShadow: '0 1px 2px rgba(37, 99, 235, 0.08)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 120ms ease',
};

const styleSpecialKey: React.CSSProperties = {
  height: '50px',
  borderRadius: '10px',
  backgroundColor: '#F8FAFC',
  color: '#475569',
  fontSize: '14px',
  fontWeight: 600,
  border: '1px solid #E2E8F0',
  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.02)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 120ms ease',
};

const styleClearKey: React.CSSProperties = {
  height: '50px',
  borderRadius: '10px',
  backgroundColor: '#FEF2F2',
  color: '#DC2626',
  fontSize: '14px',
  fontWeight: 700,
  border: '1px solid #FECACA',
  boxShadow: '0 1px 2px rgba(220, 38, 38, 0.04)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 120ms ease',
};

const styleEqualsKey: React.CSSProperties = {
  height: '50px',
  borderRadius: '10px',
  backgroundColor: '#2563EB',
  color: '#FFFFFF',
  fontSize: '22px',
  fontWeight: 700,
  border: 'none',
  boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'all 120ms ease',
};

export default CalculatorPage;
