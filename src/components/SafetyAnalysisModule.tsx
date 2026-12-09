import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  HardHat,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { postJson } from '../lib/apiClient';
import type { RiskLevel, SafetyFinding, SafetyInspectionRecord } from '../types/platform';

interface SafetyAnalysisModuleProps {
  inspections: SafetyInspectionRecord[];
  onSaveInspection: (
    record: Omit<SafetyInspectionRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => Promise<void>;
  onDeleteInspection: (id: string) => Promise<void>;
}

const SAMPLE_IMAGE_URL = '/src/assets/images/sample_safety_site_1796810299392.jpg';

function fileToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result || ''),
        mimeType: file.type || 'image/jpeg',
        name: file.name,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function urlToDataUrl(url: string): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Unable to load sample construction image.');
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        dataUrl: String(reader.result || ''),
        mimeType,
        name: 'sample_safety_site.jpg',
      });
    reader.onerror = () => reject(new Error('Failed to encode sample image.'));
    reader.readAsDataURL(blob);
  });
}

export function SafetyAnalysisModule({
  inspections,
  onSaveInspection,
  onDeleteInspection,
}: SafetyAnalysisModuleProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [siteName, setSiteName] = useState('North Wing Commercial Tower');
  const [siteZone, setSiteZone] = useState('Level 3 Rebar & Column Deck');
  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [imageName, setImageName] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showOverlay, setShowOverlay] = useState(true);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<SafetyInspectionRecord | null>(
    inspections[0] || null,
  );

  useEffect(() => {
    if (!activeResult && inspections.length > 0) {
      setActiveResult(inspections[0]);
    }
  }, [inspections, activeResult]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const encoded = await fileToDataUrl(file);
      setImageDataUrl(encoded.dataUrl);
      setImageMimeType(encoded.mimeType);
      setImageName(encoded.name);
      setSelectedFindingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleLoadSample = async () => {
    setErrorMsg('');
    try {
      const encoded = await urlToDataUrl(SAMPLE_IMAGE_URL);
      setImageDataUrl(encoded.dataUrl);
      setImageMimeType(encoded.mimeType);
      setImageName(encoded.name);
      setSelectedFindingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load sample photo.');
    }
  };

  const handleAnalyze = async () => {
    if (!imageDataUrl) {
      setErrorMsg('Please upload a construction site photo or load the sample photo first.');
      return;
    }
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const payload = await postJson<{
        workersDetected: number;
        helmetsMissing: number;
        vestsMissing: number;
        complianceRate: number;
        riskLevel: RiskLevel;
        findings: SafetyFinding[];
        summary: string;
      }>('/api/safety/analyze', {
        imageBase64: imageDataUrl,
        mimeType: imageMimeType,
        siteName: siteName.trim() || 'Active Construction Site',
        siteZone: siteZone.trim() || 'General Work Zone',
      });

      const recordPayload = {
        siteName: siteName.trim() || 'Active Construction Site',
        siteZone: siteZone.trim() || 'General Work Zone',
        imageName: imageName || 'site_photo.jpg',
        previewUrl: imageDataUrl,
        workersDetected: Number(payload.workersDetected) || 0,
        helmetsMissing: Number(payload.helmetsMissing) || 0,
        vestsMissing: Number(payload.vestsMissing) || 0,
        complianceRate: Number(payload.complianceRate) || 0,
        riskLevel: payload.riskLevel || 'Medium',
        findings: Array.isArray(payload.findings) ? payload.findings : [],
        summary: String(payload.summary || ''),
      };

      await onSaveInspection(recordPayload);
      setActiveResult({
        id: `preview-${Date.now()}`,
        ownerId: 'active',
        createdAtIso: new Date().toISOString(),
        ...recordPayload,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Safety analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const getBoxColor = (finding: SafetyFinding) => {
    if (finding.category === 'ppe_compliant') return '#16a34a';
    if (finding.severity === 'Critical' || finding.severity === 'High') return '#dc2626';
    return '#d97706';
  };

  const displayPreview = imageDataUrl || activeResult?.previewUrl || '';
  const displayFindings = activeResult?.findings || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Safety Analysis</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload construction site photos to detect missing helmets, high-visibility vests, and
            visible jobsite hazards using AI vision.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ImageIcon className="w-4 h-4 text-amber-600" />
          Load Sample Site Photo
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Control & Upload Viewport */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Project / Site Name</span>
              <input
                type="text"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                maxLength={140}
                placeholder="e.g., Metro Commercial Tower"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Inspection Zone</span>
              <input
                type="text"
                value={siteZone}
                onChange={(e) => setSiteZone(e.target.value)}
                maxLength={100}
                placeholder="e.g., Level 4 West Deck"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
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
                  Click to upload construction site photo
                </p>
                <p className="text-xs text-slate-500">
                  Supports JPG, PNG, and WEBP site photographs
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 truncate max-w-xs">
                  {imageName || activeResult?.imageName || 'Uploaded site image'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOverlay((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    {showOverlay ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide Overlays
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Show Overlays
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Replace Photo
                  </button>
                </div>
              </div>

              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-950">
                <img
                  src={displayPreview}
                  alt="Construction site safety preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto max-h-[440px] object-contain mx-auto block"
                />
                {showOverlay && displayFindings.length > 0 && (
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    {displayFindings.map((finding) => {
                      const [ymin, xmin, ymax, xmax] = finding.box_2d;
                      const color = getBoxColor(finding);
                      const isSelected = selectedFindingId === finding.id;
                      return (
                        <g key={finding.id}>
                          <rect
                            x={xmin}
                            y={ymin}
                            width={Math.max(12, xmax - xmin)}
                            height={Math.max(12, ymax - ymin)}
                            fill={isSelected ? `${color}28` : 'transparent'}
                            stroke={color}
                            strokeWidth={isSelected ? 7 : 4}
                          />
                          <rect
                            x={xmin}
                            y={Math.max(0, ymin - 26)}
                            width={Math.min(340, Math.max(130, finding.label.length * 10 + 20))}
                            height={24}
                            fill={color}
                          />
                          <text
                            x={xmin + 8}
                            y={Math.max(16, ymin - 9)}
                            fill="#ffffff"
                            fontSize="16"
                            fontWeight="600"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                          >
                            {finding.label.slice(0, 30)}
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

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !imageDataUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Inspecting Site Photo...
                </>
              ) : (
                <>
                  <HardHat className="w-4 h-4 text-amber-400" />
                  Run Safety Inspection
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Findings & Metrics Panel */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Inspection Findings</h2>
            {activeResult && (
              <span
                className={`text-xs font-semibold ${
                  activeResult.riskLevel === 'Low'
                    ? 'text-emerald-700'
                    : activeResult.riskLevel === 'Medium'
                      ? 'text-amber-700'
                      : 'text-red-700'
                }`}
              >
                {activeResult.riskLevel} Risk
              </span>
            )}
          </div>

          {!activeResult ? (
            <div className="py-12 text-center space-y-2">
              <HardHat className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No inspection selected</p>
              <p className="text-xs text-slate-500">
                Upload a construction site photograph and click Run Safety Inspection to detect PPE
                compliance and visible hazards.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Workers Detected</p>
                  <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {activeResult.workersDetected}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">PPE Compliance</p>
                  <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {activeResult.complianceRate}%
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Helmets Missing</p>
                  <p
                    className={`text-xl font-semibold font-mono tabular-nums ${
                      activeResult.helmetsMissing > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {activeResult.helmetsMissing}
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <p className="text-[11px] text-slate-500">Safety Vests Missing</p>
                  <p
                    className={`text-xl font-semibold font-mono tabular-nums ${
                      activeResult.vestsMissing > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {activeResult.vestsMissing}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">AI Safety Assessment</p>
                <p className="text-sm text-slate-700 leading-relaxed">{activeResult.summary}</p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500">
                  Detected Observations ({activeResult.findings.length})
                </p>
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {activeResult.findings.map((finding) => {
                    const isViolation = finding.category !== 'ppe_compliant';
                    return (
                      <button
                        key={finding.id}
                        type="button"
                        onClick={() =>
                          setSelectedFindingId((prev) => (prev === finding.id ? null : finding.id))
                        }
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          selectedFindingId === finding.id
                            ? 'border-amber-500 bg-amber-50/40'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            {isViolation ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            )}
                            {finding.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {finding.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {finding.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved Safety History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Saved Safety Inspections</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {inspections.length} recorded
          </span>
        </div>
        {inspections.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Completed site safety inspections appear here and persist across sessions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Site & Zone</th>
                  <th className="py-2.5 px-4 text-right">Workers</th>
                  <th className="py-2.5 px-4 text-right">No Helmet</th>
                  <th className="py-2.5 px-4 text-right">No Vest</th>
                  <th className="py-2.5 px-4 text-right">Compliance</th>
                  <th className="py-2.5 px-4">Risk</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {inspections.map((item) => (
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
                        {item.siteName} · <span className="text-slate-500">{item.siteZone}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {item.workersDetected}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-600 font-medium">
                      {item.helmetsMissing}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700 font-medium">
                      {item.vestsMissing}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {item.complianceRate}%
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                      {item.riskLevel}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteInspection(item.id)}
                        aria-label={`Delete ${item.siteName}`}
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
