import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Contrast,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  ScanSearch,
  Trash2,
  Upload,
} from 'lucide-react';
import { postJson } from '../lib/apiClient';
import type { CrackAnalysisRecord, CrackDetectionBox, CrackSeverity } from '../types/platform';

interface CrackDetectionModuleProps {
  analyses: CrackAnalysisRecord[];
  onSaveAnalysis: (
    record: Omit<CrackAnalysisRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => Promise<void>;
  onDeleteAnalysis: (id: string) => Promise<void>;
}

const SAMPLE_CRACK_IMAGE_URL = '/src/assets/images/sample_concrete_crack_1796810299871.jpg';
const ELEMENT_TYPES = [
  'Reinforced Column',
  'Shear Wall',
  'Structural Beam',
  'Floor Slab',
  'Bridge Pier',
  'Foundation Footing',
];

function fileToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        dataUrl: String(reader.result || ''),
        mimeType: file.type || 'image/jpeg',
        name: file.name,
      });
    reader.onerror = () => reject(new Error('Failed to read concrete image file.'));
    reader.readAsDataURL(file);
  });
}

async function urlToDataUrl(url: string): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Unable to load sample concrete image.');
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        dataUrl: String(reader.result || ''),
        mimeType,
        name: 'sample_concrete_crack.jpg',
      });
    reader.onerror = () => reject(new Error('Failed to encode sample image.'));
    reader.readAsDataURL(blob);
  });
}

export function CrackDetectionModule({
  analyses,
  onSaveAnalysis,
  onDeleteAnalysis,
}: CrackDetectionModuleProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [structureName, setStructureName] = useState('Basement Podium Bay B2');
  const [elementType, setElementType] = useState('Reinforced Column');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [imageName, setImageName] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showOverlay, setShowOverlay] = useState(true);
  const [highContrastMode, setHighContrastMode] = useState(false);
  const [selectedCrackId, setSelectedCrackId] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<CrackAnalysisRecord | null>(
    analyses[0] || null,
  );

  useEffect(() => {
    if (!activeResult && analyses.length > 0) {
      setActiveResult(analyses[0]);
    }
  }, [analyses, activeResult]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const encoded = await fileToDataUrl(file);
      setImageDataUrl(encoded.dataUrl);
      setImageMimeType(encoded.mimeType);
      setImageName(encoded.name);
      setSelectedCrackId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    try {
      const encoded = await urlToDataUrl(SAMPLE_CRACK_IMAGE_URL);
      setImageDataUrl(encoded.dataUrl);
      setImageMimeType(encoded.mimeType);
      setImageName(encoded.name);
      setSelectedCrackId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load sample concrete photo.');
    }
  };

  const handleAnalyze = async () => {
    if (!imageDataUrl) {
      setErrorMsg('Please upload a concrete surface photo or load the sample image first.');
      return;
    }
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const payload = await postJson<{
        cracksDetected: number;
        maxSeverity: CrackSeverity;
        estimatedMaxWidthMm: number;
        cracks: CrackDetectionBox[];
        structuralRecommendation: string;
      }>('/api/cracks/analyze', {
        imageBase64: imageDataUrl,
        mimeType: imageMimeType,
        structureName: structureName.trim() || 'Concrete Structure',
        elementType,
      });

      const recordPayload = {
        structureName: structureName.trim() || 'Concrete Structure',
        elementType,
        imageName: imageName || 'concrete_surface.jpg',
        previewUrl: imageDataUrl,
        cracksDetected: Number(payload.cracksDetected) || 0,
        maxSeverity: payload.maxSeverity || 'Moderate',
        estimatedMaxWidthMm: Number(payload.estimatedMaxWidthMm) || 0,
        cracks: Array.isArray(payload.cracks) ? payload.cracks : [],
        structuralRecommendation: String(payload.structuralRecommendation || ''),
      };

      await onSaveAnalysis(recordPayload);
      setActiveResult({
        id: `preview-${Date.now()}`,
        ownerId: 'active',
        createdAtIso: new Date().toISOString(),
        ...recordPayload,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Crack detection failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const getCrackColor = (severity: CrackDetectionBox['severity']) => {
    if (severity === 'Critical' || severity === 'Severe') return '#dc2626';
    if (severity === 'Moderate') return '#d97706';
    return '#0284c7';
  };

  const displayPreview = imageDataUrl || activeResult?.previewUrl || '';
  const displayCracks = activeResult?.cracks || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Crack Detection</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload concrete surface photos to highlight visible fractures, estimate crack widths,
            and receive structural remediation recommendations.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ImageIcon className="w-4 h-4 text-amber-600" />
          Load Sample Concrete Photo
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Image Upload & Crack Highlight Viewport */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Structure / Location</span>
              <input
                type="text"
                value={structureName}
                onChange={(e) => setStructureName(e.target.value)}
                maxLength={140}
                placeholder="e.g., Basement Podium Bay B2"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Structural Element</span>
              <select
                value={elementType}
                onChange={(e) => setElementType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {ELEMENT_TYPES.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {!displayPreview ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-xl p-10 text-center cursor-pointer transition-colors space-y-3 bg-slate-50"
            >
              <Upload className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-800">
                  Click to upload concrete surface image
                </p>
                <p className="text-xs text-slate-500">
                  High-resolution close-up JPG, PNG, or WEBP recommended
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 truncate max-w-xs">
                  {imageName || activeResult?.imageName || 'Concrete surface image'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHighContrastMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      highContrastMode
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Contrast className="w-3.5 h-3.5" />
                    Enhance Cracks
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOverlay((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {showOverlay ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide Boxes
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Show Boxes
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Replace
                  </button>
                </div>
              </div>

              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-950">
                <img
                  src={displayPreview}
                  alt="Concrete surface crack inspection preview"
                  referrerPolicy="no-referrer"
                  style={
                    highContrastMode
                      ? { filter: 'grayscale(100%) contrast(1.45) brightness(1.05)' }
                      : undefined
                  }
                  className="w-full h-auto max-h-[440px] object-contain mx-auto block transition-[filter] duration-150"
                />
                {showOverlay && displayCracks.length > 0 && (
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    {displayCracks.map((crack, idx) => {
                      const [ymin, xmin, ymax, xmax] = crack.box_2d;
                      const color = getCrackColor(crack.severity);
                      const isSelected = selectedCrackId === crack.id;
                      const tag = `C${idx + 1} · ${crack.estimatedWidthMm}mm`;
                      return (
                        <g key={crack.id}>
                          <rect
                            x={xmin}
                            y={ymin}
                            width={Math.max(18, xmax - xmin)}
                            height={Math.max(18, ymax - ymin)}
                            fill={isSelected ? `${color}30` : `${color}12`}
                            stroke={color}
                            strokeWidth={isSelected ? 7 : 4}
                            strokeDasharray={crack.severity === 'Minor' ? '10 6' : undefined}
                          />
                          <rect
                            x={xmin}
                            y={Math.max(0, ymin - 26)}
                            width={Math.min(260, tag.length * 11 + 18)}
                            height={24}
                            fill={color}
                          />
                          <text
                            x={xmin + 8}
                            y={Math.max(16, ymin - 9)}
                            fill="#ffffff"
                            fontSize="16"
                            fontWeight="600"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {tag}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !imageDataUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Scanning Concrete...
                </>
              ) : (
                <>
                  <ScanSearch className="w-4 h-4 text-amber-400" />
                  Detect Concrete Cracks
                </>
              )}
            </button>
          </div>
        </div>

        {/* Structural Findings Panel */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Structural Crack Diagnostics</h2>
            {activeResult && (
              <span
                className={`text-xs font-semibold ${
                  activeResult.maxSeverity === 'None' || activeResult.maxSeverity === 'Minor'
                    ? 'text-sky-700'
                    : activeResult.maxSeverity === 'Moderate'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {activeResult.maxSeverity} Severity
              </span>
            )}
          </div>

          {!activeResult ? (
            <div className="py-12 text-center space-y-2">
              <ScanSearch className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No concrete scan selected</p>
              <p className="text-xs text-slate-500">
                Upload a concrete image and click Detect Concrete Cracks to map fracture zones and
                estimate crack widths.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Cracks Found</p>
                  <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {activeResult.cracksDetected}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Max Width</p>
                  <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {activeResult.estimatedMaxWidthMm} mm
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Peak Class</p>
                  <p className="text-base font-semibold text-slate-900 pt-0.5">
                    {activeResult.maxSeverity}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">Engineering Recommendation</p>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeResult.structuralRecommendation}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">
                  Localized Fractures ({activeResult.cracks.length})
                </p>
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {activeResult.cracks.map((crack, idx) => (
                    <button
                      key={crack.id}
                      type="button"
                      onClick={() =>
                        setSelectedCrackId((prev) => (prev === crack.id ? null : crack.id))
                      }
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedCrackId === crack.id
                          ? 'border-amber-500 bg-amber-50/40'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          C{idx + 1}. {crack.crackType}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-600">
                          {crack.estimatedWidthMm} mm · {crack.estimatedLengthCm} cm
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {crack.orientation} · {crack.severity}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {crack.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved Concrete Scan History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Saved Crack Analyses</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {analyses.length} recorded
          </span>
        </div>
        {analyses.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Completed concrete crack detections appear here and persist across sessions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Structure & Element</th>
                  <th className="py-2.5 px-4 text-right">Cracks</th>
                  <th className="py-2.5 px-4 text-right">Max Width</th>
                  <th className="py-2.5 px-4">Peak Severity</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analyses.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveResult(item);
                          if (item.previewUrl) setImageDataUrl(item.previewUrl);
                        }}
                        className="text-left font-medium text-slate-900 hover:text-amber-700"
                      >
                        {item.structureName} ·{' '}
                        <span className="text-slate-500">{item.elementType}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {item.cracksDetected}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {item.estimatedMaxWidthMm} mm
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                      {item.maxSeverity}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteAnalysis(item.id)}
                        aria-label={`Delete ${item.structureName}`}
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
