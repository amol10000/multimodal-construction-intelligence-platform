import React, { useMemo, useState } from 'react';
import { Calculator, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { DonutBreakdownChart } from './Charts';
import type { CostEstimateRecord, MaterialCostItem } from '../types/platform';

interface CostEstimationModuleProps {
  estimates: CostEstimateRecord[];
  onSaveEstimate: (
    record: Omit<CostEstimateRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => Promise<void>;
  onDeleteEstimate: (id: string) => Promise<void>;
}

const CATEGORIES: MaterialCostItem['category'][] = [
  'Concrete & Masonry',
  'Structural Steel',
  'Formwork & Timber',
  'MEP & Finishes',
  'Labor & Equipment',
];

const PRESET_BILLS: Record<
  string,
  { title: string; items: Omit<MaterialCostItem, 'id'>[] }
> = {
  commercial: {
    title: 'Commercial Mid-Rise Frame & Envelope',
    items: [
      {
        name: 'Ready-Mix Concrete (M35 Grade)',
        category: 'Concrete & Masonry',
        unit: 'm³',
        quantity: 620,
        unitPrice: 135,
      },
      {
        name: 'TMT Reinforcement Steel (Fe 500D)',
        category: 'Structural Steel',
        unit: 'ton',
        quantity: 78,
        unitPrice: 940,
      },
      {
        name: 'Structural Steel Sections & Decking',
        category: 'Structural Steel',
        unit: 'ton',
        quantity: 42,
        unitPrice: 1280,
      },
      {
        name: 'Shuttering Plywood & Steel Props',
        category: 'Formwork & Timber',
        unit: 'sq ft',
        quantity: 14500,
        unitPrice: 4.5,
      },
      {
        name: 'HVAC, Electrical & Plumbing Rough-In',
        category: 'MEP & Finishes',
        unit: 'sq ft',
        quantity: 25000,
        unitPrice: 11.2,
      },
      {
        name: 'Skilled Masonry & Crane Operations',
        category: 'Labor & Equipment',
        unit: 'days',
        quantity: 180,
        unitPrice: 680,
      },
    ],
  },
  residential: {
    title: 'Multi-Story Residential Building',
    items: [
      {
        name: 'Ready-Mix Concrete (M25 / M30)',
        category: 'Concrete & Masonry',
        unit: 'm³',
        quantity: 280,
        unitPrice: 120,
      },
      {
        name: 'AAC Blocks & Mortar Masonry',
        category: 'Concrete & Masonry',
        unit: 'm³',
        quantity: 340,
        unitPrice: 72,
      },
      {
        name: 'Reinforcement Rebar Steel',
        category: 'Structural Steel',
        unit: 'ton',
        quantity: 34,
        unitPrice: 910,
      },
      {
        name: 'Timber Formwork & Scaffolding',
        category: 'Formwork & Timber',
        unit: 'sq ft',
        quantity: 8200,
        unitPrice: 3.8,
      },
      {
        name: 'Tile Flooring, Paint & Glazing',
        category: 'MEP & Finishes',
        unit: 'sq ft',
        quantity: 12000,
        unitPrice: 8.5,
      },
      {
        name: 'General Site Labor & Hoist Rental',
        category: 'Labor & Equipment',
        unit: 'days',
        quantity: 140,
        unitPrice: 420,
      },
    ],
  },
};

export function CostEstimationModule({
  estimates,
  onSaveEstimate,
  onDeleteEstimate,
}: CostEstimationModuleProps) {
  const [estimateTitle, setEstimateTitle] = useState('Commercial Mid-Rise Frame & Envelope');
  const [projectType, setProjectType] = useState('Commercial Mid-Rise');
  const [currency, setCurrency] = useState('USD');
  const [overheadPct, setOverheadPct] = useState<number>(8);
  const [contingencyPct, setContingencyPct] = useState<number>(10);
  const [items, setItems] = useState<MaterialCostItem[]>(() =>
    PRESET_BILLS.commercial.items.map((item, idx) => ({
      ...item,
      id: `item-${idx + 1}`,
    })),
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const totalMaterialCost = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unitPrice), 0),
    [items],
  );

  const overheadAmount = totalMaterialCost * (Math.max(0, overheadPct) / 100);
  const contingencyAmount = totalMaterialCost * (Math.max(0, contingencyPct) / 100);
  const totalEstimatedCost = totalMaterialCost + overheadAmount + contingencyAmount;

  const categorySlices = useMemo(() => {
    const colors: Record<MaterialCostItem['category'], string> = {
      'Concrete & Masonry': '#0f172a',
      'Structural Steel': '#d97706',
      'Formwork & Timber': '#0284c7',
      'MEP & Finishes': '#16a34a',
      'Labor & Equipment': '#64748b',
    };
    const sums: Record<string, number> = {};
    for (const item of items) {
      const cost = Math.max(0, item.quantity) * Math.max(0, item.unitPrice);
      sums[item.category] = (sums[item.category] || 0) + cost;
    }
    return Object.entries(sums).map(([label, value]) => ({
      label,
      value,
      color: colors[label as MaterialCostItem['category']] || '#475569',
    }));
  }, [items]);

  const handleLoadPreset = (key: 'commercial' | 'residential') => {
    const preset = PRESET_BILLS[key];
    setEstimateTitle(preset.title);
    setProjectType(key === 'commercial' ? 'Commercial Mid-Rise' : 'Residential Apartment');
    setItems(preset.items.map((it, i) => ({ ...it, id: `item-${Date.now()}-${i}` })));
    setSavedNotice('');
  };

  const handleAddRow = () => {
    if (items.length >= 50) return;
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        name: 'New Material / Resource',
        category: 'Concrete & Masonry',
        unit: 'units',
        quantity: 10,
        unitPrice: 100,
      },
    ]);
  };

  const updateItem = <K extends keyof MaterialCostItem>(
    id: string,
    field: K,
    value: MaterialCostItem[K],
  ) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
    setSavedNotice('');
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setSavedNotice('');
  };

  const handleSave = async () => {
    if (!estimateTitle.trim() || items.length === 0) return;
    setSaving(true);
    setSavedNotice('');
    try {
      await onSaveEstimate({
        estimateTitle: estimateTitle.trim(),
        projectType,
        currency,
        contingencyPct: Number(contingencyPct) || 0,
        overheadPct: Number(overheadPct) || 0,
        totalMaterialCost: Math.round(totalMaterialCost * 100) / 100,
        totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
        items,
      });
      setSavedNotice('Cost estimate saved to workspace.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Cost Estimation</h1>
          <p className="text-sm text-slate-600 mt-1">
            Calculate bill-of-quantities material costs, labor allocations, site overhead, and
            project contingency.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleLoadPreset('commercial')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Commercial BOQ Preset
          </button>
          <button
            type="button"
            onClick={() => handleLoadPreset('residential')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Residential BOQ Preset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Editable Bill of Quantities */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="sm:col-span-2 block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Estimate Title</span>
              <input
                type="text"
                maxLength={140}
                value={estimateTitle}
                onChange={(e) => setEstimateTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (Rs)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </label>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3">Material / Resource</th>
                  <th className="py-2.5 px-2">Category</th>
                  <th className="py-2.5 px-2 w-20">Unit</th>
                  <th className="py-2.5 px-2 w-24 text-right">Qty</th>
                  <th className="py-2.5 px-2 w-28 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Line Total</th>
                  <th className="py-2.5 px-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {items.map((item) => {
                  const lineTotal =
                    Math.max(0, item.quantity) * Math.max(0, item.unitPrice);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={item.name}
                          maxLength={100}
                          onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                          className="w-full min-w-[160px] px-2 py-1.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updateItem(
                              item.id,
                              'category',
                              e.target.value as MaterialCostItem['category'],
                            )
                          }
                          className="px-2 py-1.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={item.unit}
                          maxLength={20}
                          onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                          className="w-16 px-2 py-1.5 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.id, 'quantity', Math.max(0, Number(e.target.value)))
                          }
                          className="w-20 px-2 py-1.5 text-xs text-right font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(item.id, 'unitPrice', Math.max(0, Number(e.target.value)))
                          }
                          className="w-24 px-2 py-1.5 text-xs text-right font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {currency} {lineTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleAddRow}
              disabled={items.length >= 50}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Material Line Item
            </button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">{savedNotice}</span>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || items.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 text-amber-400" />
                    Save Cost Estimate
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Summary & Breakdown */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Calculator className="w-4 h-4 text-amber-600" />
            <h2 className="text-base font-semibold text-slate-900">Cost Breakdown</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Site Overhead (%)</span>
              <input
                type="number"
                min={0}
                max={50}
                value={overheadPct}
                onChange={(e) => setOverheadPct(Math.max(0, Math.min(50, Number(e.target.value))))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Contingency (%)</span>
              <input
                type="number"
                min={0}
                max={50}
                value={contingencyPct}
                onChange={(e) =>
                  setContingencyPct(Math.max(0, Math.min(50, Number(e.target.value))))
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
          </div>

          <div className="space-y-2.5 text-sm border-t border-b border-slate-100 py-4">
            <div className="flex justify-between text-slate-600">
              <span>Direct Materials & Labor</span>
              <span className="font-mono tabular-nums text-slate-900">
                {currency} {Math.round(totalMaterialCost).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Site Overhead ({overheadPct}%)</span>
              <span className="font-mono tabular-nums text-slate-900">
                {currency} {Math.round(overheadAmount).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Contingency Reserve ({contingencyPct}%)</span>
              <span className="font-mono tabular-nums text-slate-900">
                {currency} {Math.round(contingencyAmount).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 text-base font-semibold text-slate-900">
              <span>Total Estimated Cost</span>
              <span className="font-mono tabular-nums text-amber-700">
                {currency} {Math.round(totalEstimatedCost).toLocaleString()}
              </span>
            </div>
          </div>

          <DonutBreakdownChart
            slices={categorySlices}
            centerLabel="Direct Cost"
            centerValue={`${currency} ${Math.round(totalMaterialCost).toLocaleString()}`}
          />
        </div>
      </div>

      {/* Saved Cost Estimates */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Saved Cost Estimates</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {estimates.length} saved
          </span>
        </div>
        {estimates.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Save an estimate above to compare project budgets across sessions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Estimate Title</th>
                  <th className="py-2.5 px-4 text-right">Line Items</th>
                  <th className="py-2.5 px-4 text-right">Direct Cost</th>
                  <th className="py-2.5 px-4 text-right">Total Estimated</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {estimates.map((est) => (
                  <tr key={est.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6">
                      <button
                        type="button"
                        onClick={() => {
                          setEstimateTitle(est.estimateTitle);
                          setProjectType(est.projectType);
                          setCurrency(est.currency);
                          setOverheadPct(est.overheadPct);
                          setContingencyPct(est.contingencyPct);
                          setItems(est.items);
                        }}
                        className="font-medium text-slate-900 hover:text-amber-700 text-left"
                      >
                        {est.estimateTitle}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {est.items.length}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {est.currency} {Math.round(est.totalMaterialCost).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {est.currency} {Math.round(est.totalEstimatedCost).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteEstimate(est.id)}
                        aria-label={`Delete ${est.estimateTitle}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
