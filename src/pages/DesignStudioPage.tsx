import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  Circle,
  FabricImage,
  IText,
  Line,
  Polygon,
  Rect,
  Shadow,
  Textbox,
  Triangle,
  filters,
  loadSVGFromString,
  util,
  type FabricObject,
} from 'fabric';
import { jsPDF } from 'jspdf';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Check,
  Copy,
  CreditCard,
  Crop,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Image as ImageIcon,
  Italic,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  Redo2,
  RefreshCw,
  Save,
  Shapes,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Underline,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch, getAuthToken } from '../lib/api';
import { PHONE_COVER_SIZES } from '../lib/phoneCoverSizes';
import { syncStudioProjectToSupabase, uploadUserFileToStorage } from '../lib/supabaseClient';
import type {
  DesignProject,
  StudioConfig,
  StudioEligibility,
  StudioTemplate,
} from '../types';

type LeftToolTab = 'templates' | 'uploads' | 'text' | 'elements' | 'backgrounds' | 'ai' | 'layers';

interface PurchasedStudioAsset {
  product_id: number;
  title: string;
  slug: string;
  category_slug: string;
  thumbnail_url: string;
  file_format: string;
  resolution: string;
}

interface LayerEntry {
  index: number;
  type: string;
  label: string;
  locked: boolean;
  visible: boolean;
}

const CANVAS_PRESETS = [
  { label: 'Square Social (1080×1080)', w: 1080, h: 1080 },
  { label: 'Instagram Story (1080×1920)', w: 1080, h: 1920 },
  { label: 'YouTube Thumbnail (1280×720)', w: 1280, h: 720 },
  { label: 'FHD Presentation (1920×1080)', w: 1920, h: 1080 },
  { label: 'Business Flyer (1200×1600)', w: 1200, h: 1600 },
  { label: 'Print Poster (1500×2000)', w: 1500, h: 2000 },
  { label: 'E-Book Cover (1410×2250)', w: 1410, h: 2250 },
  ...PHONE_COVER_SIZES.map((s) => ({
    label: `Phone Cover · ${s.label} (${s.w}×${s.h})`,
    w: s.w,
    h: s.h,
  })),
];

const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'Inter',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Verdana',
  'Trebuchet MS',
  'Impact',
];

const COLOR_SWATCHES = [
  '#FFFFFF',
  '#0B0F19',
  '#2B2BD6',
  '#00C6B8',
  '#F4B400',
  '#EF4444',
  '#10B981',
  '#8B5CF6',
  '#F97316',
  '#EC4899',
  '#F1F5F9',
  '#1E293B',
];

const STICKER_SVGS: Array<{ name: string; svg: string }> = [
  {
    name: 'Verified Star Badge',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><circle cx="80" cy="80" r="72" fill="#2B2BD6"/><path d="M80 28l15 31 34 5-25 24 6 34-30-16-30 16 6-34-25-24 34-5z" fill="#F4B400"/></svg>',
  },
  {
    name: 'Teal Check Seal',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect x="10" y="10" width="140" height="140" rx="34" fill="#00C6B8"/><path d="M46 82l23 23 45-48" stroke="#0B0F19" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
  },
  {
    name: 'Crown Emblem',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="140" viewBox="0 0 160 140"><path d="M18 112L10 38l40 34 30-50 30 50 40-34-8 74H18z" fill="#F4B400"/><rect x="18" y="116" width="124" height="14" rx="6" fill="#2B2BD6"/></svg>',
  },
  {
    name: 'Heart Accent',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="150" viewBox="0 0 160 150"><path d="M80 136S18 96 18 52c0-20 15-36 35-36 12 0 22 6 27 16 5-10 15-16 27-16 20 0 35 16 35 36 0 44-62 84-62 84z" fill="#EF4444"/></svg>',
  },
  {
    name: 'ATOZ Official Watermark',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="72" viewBox="0 0 260 72"><rect width="260" height="72" rx="14" fill="#0B0F19" fill-opacity="0.82"/><rect x="8" y="8" width="56" height="56" rx="10" fill="#2B2BD6"/><text x="36" y="45" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="28">AZ</text><text x="82" y="44" fill="#FFFFFF" font-family="sans-serif" font-weight="800" font-size="22">ATOZ STUDIO</text></svg>',
  },
];

async function urlToSafeDataUrl(url: string): Promise<string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token && url.startsWith('/api/')) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(url, { headers });
  if (!resp.ok) {
    throw new Error(`Unable to load master asset (HTTP ${resp.status})`);
  }
  const blob = await resp.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image asset'));
    reader.readAsDataURL(blob);
  });
}

function getNaturalImageSize(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1080, h: img.naturalHeight || 1080 });
    img.onerror = () => resolve({ w: 1080, h: 1080 });
    img.src = dataUrl;
  });
}

export const DesignStudioPage: React.FC<{
  productIdParam?: number | null;
  projectIdParam?: number | null;
}> = ({ productIdParam = null, projectIdParam = null }) => {
  const { user, navigate, notify } = useApp();

  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<Canvas | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const isRestoringHistoryRef = useRef(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cropRectRef = useRef<Rect | null>(null);

  const [studioConfig, setStudioConfig] = useState<StudioConfig | null>(null);
  const [eligibility, setEligibility] = useState<StudioEligibility | null>(null);
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [purchasedAssets, setPurchasedAssets] = useState<PurchasedStudioAsset[]>([]);
  const [loadingStudio, setLoadingStudio] = useState(true);
  const [accessBlockedReason, setAccessBlockedReason] = useState<string | null>(null);

  // Project & Canvas State
  const [projectId, setProjectId] = useState<number | null>(projectIdParam || null);
  const [linkedProductId, setLinkedProductId] = useState<number | null>(productIdParam || null);
  const [projectTitle, setProjectTitle] = useState('Untitled ATOZ Design');
  const [canvasWidth, setCanvasWidth] = useState(1080);
  const [canvasHeight, setCanvasHeight] = useState(1080);
  const [canvasBg, setCanvasBg] = useState('#FFFFFF');
  const [transparentBg, setTransparentBg] = useState(false);
  const [zoom, setZoom] = useState(0.55);
  const [showGrid, setShowGrid] = useState(false);
  const [studioDark, setStudioDark] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'unsaved' | 'saving'>('saved');

  // Tool & Selection State
  const [leftTab, setLeftTab] = useState<LeftToolTab>('templates');
  const [layers, setLayers] = useState<LayerEntry[]>([]);
  const [selectedTick, setSelectedTick] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [cropMode, setCropMode] = useState(false);

  // User Credits & Plan
  const [aiCredits, setAiCredits] = useState(10);
  const [studioPlan, setStudioPlan] = useState('free');

  // AI Tool Panel State
  const [aiOp, setAiOp] = useState<
    | 'remove_bg'
    | 'replace_bg'
    | 'enhance'
    | 'upscale'
    | 'remove_object'
    | 'replace_object'
    | 'restore'
    | 'expand'
    | 'generate'
    | 'img2img'
    | 'custom_prompt'
  >('remove_bg');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiHighRes, setAiHighRes] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);
  const [aiCopyText, setAiCopyText] = useState<string | null>(null);

  // Modals
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewSnapshotUrl, setPreviewSnapshotUrl] = useState('');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<
    'png' | 'transparent-png' | 'jpg' | 'jpeg' | 'webp' | 'pdf' | 'svg'
  >('png');
  const [exportScale, setExportScale] = useState<1 | 2 | 4>(1);
  const [exportCustomW, setExportCustomW] = useState(1080);
  const [exportCustomH, setExportCustomH] = useState(1080);
  const [exporting, setExporting] = useState(false);

  // Monetization Modal
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeOrder, setUpgradeOrder] = useState<{
    id: number;
    planType: string;
    amount: number;
    creditsGranted: number;
    paypalUrl: string;
  } | null>(null);
  const [upgradeTxnRef, setUpgradeTxnRef] = useState('');

  // Selected Object Inspector State
  const [inspector, setInspector] = useState({
    hasObject: false,
    type: '',
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    angle: 0,
    opacity: 1,
    fill: '#2B2BD6',
    stroke: '#0F172A',
    strokeWidth: 0,
    rx: 0,
    hasShadow: false,
    shadowBlur: 18,
    shadowColor: '#000000',
    locked: false,
    // Text
    textValue: '',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 48,
    fontWeight: 'normal',
    fontStyle: 'normal',
    underline: false,
    textAlign: 'left',
    textBg: '',
    // Image Adjustments
    brightness: 0,
    contrast: 0,
    saturation: 0,
    exposure: 1,
    sharpness: 0,
    presetFilter: 'none',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImgInputRef = useRef<HTMLInputElement | null>(null);

  const syncLayersAndInspector = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const objs = canvas.getObjects().filter((o) => !(o as unknown as Record<string, unknown>).isCropOverlay);
    setLayers(
      objs
        .map((obj, idx) => {
          const objType = obj.type || 'object';
          const textPreview =
            'text' in obj && typeof (obj as IText).text === 'string'
              ? `"${(obj as IText).text.slice(0, 18)}"`
              : '';
          return {
            index: idx,
            type: objType,
            label: textPreview || `${objType.toUpperCase()} #${idx + 1}`,
            locked: Boolean(obj.lockMovementX && obj.lockMovementY),
            visible: obj.visible !== false,
          };
        })
        .reverse()
    );

    const active = canvas.getActiveObject();
    if (!active || (active as unknown as Record<string, unknown>).isCropOverlay) {
      setInspector((prev) => ({ ...prev, hasObject: false, type: '' }));
      return;
    }

    const imgMeta = (active as unknown as Record<string, unknown>).studioAdjust as
      | {
          brightness: number;
          contrast: number;
          saturation: number;
          exposure: number;
          sharpness: number;
          presetFilter: string;
        }
      | undefined;

    setInspector({
      hasObject: true,
      type: active.type || 'object',
      left: Math.round(active.left || 0),
      top: Math.round(active.top || 0),
      width: Math.round(active.getScaledWidth()),
      height: Math.round(active.getScaledHeight()),
      angle: Math.round(active.angle || 0),
      opacity: Number((active.opacity ?? 1).toFixed(2)),
      fill: typeof active.fill === 'string' ? active.fill : '#2B2BD6',
      stroke: typeof active.stroke === 'string' ? active.stroke : '#0F172A',
      strokeWidth: Number(active.strokeWidth || 0),
      rx: 'rx' in active ? Number((active as Rect).rx || 0) : 0,
      hasShadow: Boolean(active.shadow),
      shadowBlur: active.shadow ? Number((active.shadow as Shadow).blur || 18) : 18,
      shadowColor: active.shadow ? String((active.shadow as Shadow).color || '#000000') : '#000000',
      locked: Boolean(active.lockMovementX && active.lockMovementY),
      textValue: 'text' in active ? String((active as IText).text || '') : '',
      fontFamily: 'fontFamily' in active ? String((active as IText).fontFamily || 'Plus Jakarta Sans') : 'Plus Jakarta Sans',
      fontSize: 'fontSize' in active ? Number((active as IText).fontSize || 48) : 48,
      fontWeight: 'fontWeight' in active ? String((active as IText).fontWeight || 'normal') : 'normal',
      fontStyle: 'fontStyle' in active ? String((active as IText).fontStyle || 'normal') : 'normal',
      underline: 'underline' in active ? Boolean((active as IText).underline) : false,
      textAlign: 'textAlign' in active ? String((active as IText).textAlign || 'left') : 'left',
      textBg: 'textBackgroundColor' in active ? String((active as IText).textBackgroundColor || '') : '',
      brightness: imgMeta?.brightness ?? 0,
      contrast: imgMeta?.contrast ?? 0,
      saturation: imgMeta?.saturation ?? 0,
      exposure: imgMeta?.exposure ?? 1,
      sharpness: imgMeta?.sharpness ?? 0,
      presetFilter: imgMeta?.presetFilter ?? 'none',
    });
    setSelectedTick((t) => t + 1);
  }, []);

  const pushHistory = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || isRestoringHistoryRef.current) return;
    const json = JSON.stringify(canvas.toObject(['studioAdjust', 'selectable', 'evented', 'lockMovementX', 'lockMovementY', 'lockScalingX', 'lockScalingY', 'lockRotation']));
    const nextStack = historyRef.current.slice(0, historyIdxRef.current + 1);
    if (nextStack[nextStack.length - 1] === json) return;
    nextStack.push(json);
    if (nextStack.length > 35) nextStack.shift();
    historyRef.current = nextStack;
    historyIdxRef.current = nextStack.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
    setSaveStatus('unsaved');
  }, []);

  const handleUndo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || historyIdxRef.current <= 0) return;
    isRestoringHistoryRef.current = true;
    historyIdxRef.current -= 1;
    const snapshot = historyRef.current[historyIdxRef.current];
    await canvas.loadFromJSON(snapshot);
    canvas.requestRenderAll();
    isRestoringHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    syncLayersAndInspector();
  }, [syncLayersAndInspector]);

  const handleRedo = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas || historyIdxRef.current >= historyRef.current.length - 1) return;
    isRestoringHistoryRef.current = true;
    historyIdxRef.current += 1;
    const snapshot = historyRef.current[historyIdxRef.current];
    await canvas.loadFromJSON(snapshot);
    canvas.requestRenderAll();
    isRestoringHistoryRef.current = false;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
    syncLayersAndInspector();
  }, [syncLayersAndInspector]);

  const fitZoomToStage = useCallback((w: number, h: number) => {
    const stage = stageContainerRef.current;
    if (!stage) return;
    const availW = Math.max(320, stage.clientWidth - 48);
    const availH = Math.max(260, stage.clientHeight - 48);
    const ratio = Math.min(availW / w, availH / h, 1);
    setZoom(Math.max(0.15, Math.min(1.5, Number(ratio.toFixed(2)))));
  }, []);

  // Save Project (manual + auto-save)
  const saveProjectToServer = useCallback(
    async (silent = false): Promise<number | null> => {
      const canvas = fabricRef.current;
      if (!canvas || !user || accessBlockedReason) return null;
      setSaving(true);
      setSaveStatus('saving');
      try {
        const serialized = JSON.stringify(
          canvas.toObject([
            'studioAdjust',
            'lockMovementX',
            'lockMovementY',
            'lockScalingX',
            'lockScalingY',
            'lockRotation',
          ])
        );
        const previewScale = Math.min(0.4, 480 / Math.max(canvasWidth, canvasHeight));
        const previewDataUrl = canvas.toDataURL({
          format: 'webp',
          quality: 0.85,
          multiplier: Math.max(0.12, previewScale),
        });

        if (projectId) {
          await apiFetch<{ ok: boolean; project: DesignProject }>(`/api/studio/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify({
              title: projectTitle,
              canvasJson: serialized,
              width: canvasWidth,
              height: canvasHeight,
              backgroundColor: transparentBg ? 'transparent' : canvasBg,
              previewDataUrl,
            }),
          });
          void syncStudioProjectToSupabase({
            localProjectId: projectId,
            productId: linkedProductId,
            title: projectTitle,
            canvasJson: serialized,
            previewUrl: previewDataUrl.slice(0, 2048),
            width: canvasWidth,
            height: canvasHeight,
            backgroundColor: transparentBg ? 'transparent' : canvasBg,
          });
          setSaveStatus('saved');
          if (!silent) notify('Design project saved to My Design Studio.', 'success');
          return projectId;
        } else {
          const res = await apiFetch<{ ok: boolean; project: DesignProject }>('/api/studio/projects', {
            method: 'POST',
            body: JSON.stringify({
              productId: linkedProductId,
              title: projectTitle,
              canvasJson: serialized,
              width: canvasWidth,
              height: canvasHeight,
              backgroundColor: transparentBg ? 'transparent' : canvasBg,
              previewDataUrl,
            }),
          });
          void syncStudioProjectToSupabase({
            localProjectId: res.project.id,
            productId: linkedProductId,
            title: projectTitle,
            canvasJson: serialized,
            previewUrl: previewDataUrl.slice(0, 2048),
            width: canvasWidth,
            height: canvasHeight,
            backgroundColor: transparentBg ? 'transparent' : canvasBg,
          });
          setProjectId(res.project.id);
          setSaveStatus('saved');
          if (!silent) notify('New design project saved to My Design Studio.', 'success');
          return res.project.id;
        }
      } catch (err) {
        setSaveStatus('unsaved');
        if (!silent) {
          notify(err instanceof Error ? err.message : 'Unable to save project.', 'error');
        }
        return null;
      } finally {
        setSaving(false);
      }
    },
    [
      accessBlockedReason,
      canvasBg,
      canvasHeight,
      canvasWidth,
      linkedProductId,
      notify,
      projectId,
      projectTitle,
      transparentBg,
      user,
    ]
  );

  // Auto-save debounced 4s after unsaved edits when signed in & project already exists
  useEffect(() => {
    if (saveStatus !== 'unsaved' || !user || !projectId || accessBlockedReason) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      void saveProjectToServer(true);
    }, 4500);
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [saveStatus, user, projectId, accessBlockedReason, saveProjectToServer]);

  // Initialize Fabric.js Canvas
  useEffect(() => {
    if (!canvasElRef.current || accessBlockedReason) return;
    const canvas = new Canvas(canvasElRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: transparentBg ? '' : canvasBg,
      preserveObjectStacking: true,
      selection: true,
    });
    fabricRef.current = canvas;

    const onModified = () => {
      pushHistory();
      syncLayersAndInspector();
    };
    const onSelect = () => syncLayersAndInspector();

    canvas.on('object:added', onModified);
    canvas.on('object:modified', onModified);
    canvas.on('object:removed', onModified);
    canvas.on('selection:created', onSelect);
    canvas.on('selection:updated', onSelect);
    canvas.on('selection:cleared', onSelect);

    pushHistory();
    fitZoomToStage(canvasWidth, canvasHeight);

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessBlockedReason]);

  // Keep canvas size & background synced without recreating canvas
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.setDimensions({ width: canvasWidth, height: canvasHeight });
    canvas.backgroundColor = transparentBg ? '' : canvasBg;
    canvas.requestRenderAll();
    setExportCustomW(canvasWidth);
    setExportCustomH(canvasHeight);
  }, [canvasWidth, canvasHeight, canvasBg, transparentBg]);

  // Load initial Studio config, templates, and product/project target
  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      setLoadingStudio(true);
      setAccessBlockedReason(null);
      try {
        const [cfgRes, tplRes] = await Promise.all([
          apiFetch<StudioConfig>('/api/studio/config'),
          apiFetch<{ templates: StudioTemplate[] }>('/api/studio/templates'),
        ]);
        if (cancelled) return;
        setStudioConfig(cfgRes);
        setTemplates(tplRes.templates || []);

        if (!cfgRes.enabled) {
          setAccessBlockedReason('ATOZ Design Studio is currently disabled by an administrator.');
          return;
        }

        if (user) {
          try {
            const myRes = await apiFetch<{
              profile: { ai_credits: number; studio_plan: string; studio_access: number };
              purchasedTemplates: PurchasedStudioAsset[];
            }>('/api/studio/my-studio');
            if (!cancelled) {
              setAiCredits(myRes.profile?.ai_credits ?? 10);
              setStudioPlan(myRes.profile?.studio_plan || 'free');
              setPurchasedAssets(myRes.purchasedTemplates || []);
              if (myRes.profile?.studio_access === 0) {
                setAccessBlockedReason('Design Studio access has been restricted on this account.');
                return;
              }
            }
          } catch {
            // ignore optional studio profile preload failure
          }
        }

        if (projectIdParam) {
          if (!user) {
            setAccessBlockedReason('Please sign in to open your saved Design Studio project.');
            return;
          }
          const projRes = await apiFetch<{ project: DesignProject }>(`/api/studio/projects/${projectIdParam}`);
          if (cancelled) return;
          const p = projRes.project;
          setProjectId(p.id);
          setLinkedProductId(p.product_id);
          setProjectTitle(p.title);
          setCanvasWidth(p.width);
          setCanvasHeight(p.height);
          setTransparentBg(p.background_color === 'transparent');
          setCanvasBg(p.background_color === 'transparent' ? '#FFFFFF' : p.background_color || '#FFFFFF');

          setTimeout(async () => {
            const canvas = fabricRef.current;
            if (!canvas) return;
            isRestoringHistoryRef.current = true;
            await canvas.loadFromJSON(p.canvas_json);
            canvas.requestRenderAll();
            isRestoringHistoryRef.current = false;
            fitZoomToStage(p.width, p.height);
            historyRef.current = [];
            historyIdxRef.current = -1;
            pushHistory();
            syncLayersAndInspector();
            setSaveStatus('saved');
          }, 80);
        } else if (productIdParam) {
          const elig = await apiFetch<StudioEligibility>(`/api/studio/eligibility/${productIdParam}`);
          if (cancelled) return;
          setEligibility(elig);
          setAiCredits(elig.aiCredits);
          setStudioPlan(elig.studioPlan);

          if (!elig.editable) {
            setAccessBlockedReason('This digital product is not enabled for Design Studio editing.');
            return;
          }
          if (!user) {
            setAccessBlockedReason('Please sign in to verify your purchase and unlock this product in ATOZ Design Studio.');
            return;
          }
          if (!elig.purchased || !elig.assetUrl) {
            setAccessBlockedReason('Purchase verification required. Buy this digital product first to customize and export it in ATOZ Design Studio.');
            return;
          }

          const urlSearch = new URLSearchParams(window.location.search);
          const reqW = Number(urlSearch.get('w'));
          const reqH = Number(urlSearch.get('h'));
          const reqDevice = urlSearch.get('device');

          setLinkedProductId(elig.product.id);
          setProjectTitle(
            reqDevice ? `${elig.product.title} — ${reqDevice}` : `${elig.product.title} — Custom`
          );
          const dataUrl = await urlToSafeDataUrl(elig.assetUrl);
          if (cancelled) return;
          const nat = await getNaturalImageSize(dataUrl);
          const hasExplicitPhoneSize =
            Number.isFinite(reqW) && Number.isFinite(reqH) && reqW >= 400 && reqH >= 400;
          const targetW = hasExplicitPhoneSize
            ? Math.min(2400, Math.round(reqW))
            : elig.product.category_slug === 'mobile-cover-design'
            ? 1290
            : Math.min(2000, Math.max(800, nat.w));
          const targetH = hasExplicitPhoneSize
            ? Math.min(3400, Math.round(reqH))
            : elig.product.category_slug === 'mobile-cover-design'
            ? 2796
            : Math.round((targetW / nat.w) * nat.h);
          setCanvasWidth(targetW);
          setCanvasHeight(targetH);

          setTimeout(async () => {
            const canvas = fabricRef.current;
            if (!canvas) return;
            const imgObj = await FabricImage.fromURL(dataUrl);
            const scale = Math.max(targetW / nat.w, targetH / nat.h);
            imgObj.scale(scale);
            imgObj.set({
              left: (targetW - nat.w * scale) / 2,
              top: (targetH - nat.h * scale) / 2,
            });
            canvas.clear();
            canvas.backgroundColor = '#FFFFFF';
            canvas.add(imgObj);
            canvas.setActiveObject(imgObj);
            canvas.requestRenderAll();
            fitZoomToStage(targetW, targetH);
            historyRef.current = [];
            historyIdxRef.current = -1;
            pushHistory();
            syncLayersAndInspector();
          }, 80);
        }
      } catch (err) {
        if (!cancelled) {
          setAccessBlockedReason(err instanceof Error ? err.message : 'Unable to initialize Design Studio.');
        }
      } finally {
        if (!cancelled) setLoadingStudio(false);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIdParam, projectIdParam, user?.id]);

  // Keyboard shortcuts (Delete, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const canvas = fabricRef.current;
      if (!canvas) return;
      const active = canvas.getActiveObject();
      if (active && 'isEditing' in active && (active as IText).isEditing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) void handleRedo();
        else void handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        void handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (active) {
          e.preventDefault();
          canvas.remove(active);
          canvas.discardActiveObject();
          canvas.requestRenderAll();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  // ================= OBJECT CREATION ACTIONS =================
  const addTextLayer = (preset: 'heading' | 'subheading' | 'body') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const textMap = {
      heading: new Textbox('Add Your Headline', {
        left: Math.round(canvasWidth * 0.12),
        top: Math.round(canvasHeight * 0.25),
        width: Math.round(canvasWidth * 0.72),
        fontSize: Math.round(canvasWidth * 0.068),
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '800',
        fill: '#0F172A',
      }),
      subheading: new Textbox('Customize font, colors & alignment', {
        left: Math.round(canvasWidth * 0.12),
        top: Math.round(canvasHeight * 0.42),
        width: Math.round(canvasWidth * 0.65),
        fontSize: Math.round(canvasWidth * 0.036),
        fontFamily: 'Inter',
        fontWeight: '600',
        fill: '#2B2BD6',
      }),
      body: new Textbox('Double-click any text block to edit copy directly on the canvas.', {
        left: Math.round(canvasWidth * 0.12),
        top: Math.round(canvasHeight * 0.56),
        width: Math.round(canvasWidth * 0.68),
        fontSize: Math.round(canvasWidth * 0.025),
        fontFamily: 'Inter',
        fontWeight: '400',
        fill: '#334155',
      }),
    };
    const obj = textMap[preset];
    canvas.add(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  };

  const addShape = (kind: 'rect' | 'rounded' | 'circle' | 'triangle' | 'star' | 'line') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const cx = Math.round(canvasWidth * 0.35);
    const cy = Math.round(canvasHeight * 0.35);
    let shape: FabricObject;
    if (kind === 'rect') {
      shape = new Rect({ left: cx, top: cy, width: 260, height: 180, fill: '#2B2BD6' });
    } else if (kind === 'rounded') {
      shape = new Rect({ left: cx, top: cy, width: 280, height: 180, rx: 28, ry: 28, fill: '#00C6B8' });
    } else if (kind === 'circle') {
      shape = new Circle({ left: cx, top: cy, radius: 110, fill: '#F4B400' });
    } else if (kind === 'triangle') {
      shape = new Triangle({ left: cx, top: cy, width: 220, height: 200, fill: '#2B2BD6' });
    } else if (kind === 'line') {
      shape = new Line([0, 0, 320, 0], { left: cx, top: cy, stroke: '#0F172A', strokeWidth: 8 });
    } else {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 110 : 48;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push({ x: Math.cos(a) * r + 110, y: Math.sin(a) * r + 110 });
      }
      shape = new Polygon(pts, { left: cx, top: cy, fill: '#F4B400' });
    }
    canvas.add(shape);
    canvas.setActiveObject(shape);
    canvas.requestRenderAll();
  };

  const addStickerSvg = async (svgString: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const parsed = await loadSVGFromString(svgString);
    const nonNull = parsed.objects.filter((o): o is FabricObject => Boolean(o));
    const grouped = util.groupSVGElements(nonNull, parsed.options);
    grouped.set({ left: Math.round(canvasWidth * 0.3), top: Math.round(canvasHeight * 0.3) });
    grouped.scaleToWidth(Math.min(260, canvasWidth * 0.28));
    canvas.add(grouped);
    canvas.setActiveObject(grouped);
    canvas.requestRenderAll();
  };

  const handleImageFileUpload = async (file: File, replaceSelected = false) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    // Upload image privately into the user's Supabase storage folder (`${uid}/studio/...`) in background
    void uploadUserFileToStorage('studio', file).catch(() => {});

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });
    const img = await FabricImage.fromURL(dataUrl);
    if (replaceSelected) {
      const active = canvas.getActiveObject();
      if (active && active instanceof FabricImage) {
        const prevW = active.getScaledWidth();
        const prevLeft = active.left || 0;
        const prevTop = active.top || 0;
        img.scaleToWidth(prevW);
        img.set({ left: prevLeft, top: prevTop });
        canvas.remove(active);
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.requestRenderAll();
        notify('Selected image replaced cleanly and backed up to your cloud folder.', 'success');
        return;
      }
    }
    img.scaleToWidth(Math.min(canvasWidth * 0.65, 720));
    img.set({ left: Math.round(canvasWidth * 0.15), top: Math.round(canvasHeight * 0.15) });
    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    notify('Image added to canvas and saved to your private cloud folder.', 'success');
  };

  const loadTemplateOnCanvas = async (tpl: StudioTemplate) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    isRestoringHistoryRef.current = true;
    setCanvasWidth(tpl.width);
    setCanvasHeight(tpl.height);
    setProjectTitle(tpl.name);
    canvas.setDimensions({ width: tpl.width, height: tpl.height });
    await canvas.loadFromJSON(tpl.canvas_json);
    const bg = typeof canvas.backgroundColor === 'string' && canvas.backgroundColor ? canvas.backgroundColor : '#FFFFFF';
    setCanvasBg(bg);
    setTransparentBg(false);
    canvas.requestRenderAll();
    isRestoringHistoryRef.current = false;
    fitZoomToStage(tpl.width, tpl.height);
    pushHistory();
    syncLayersAndInspector();
    notify(`Loaded template "${tpl.name}".`, 'success');
  };

  const loadPurchasedProductOnCanvas = async (asset: PurchasedStudioAsset) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    try {
      const dataUrl = await urlToSafeDataUrl(`/api/studio/products/${asset.product_id}/master-image`);
      const nat = await getNaturalImageSize(dataUrl);
      const targetW = Math.min(2000, Math.max(800, nat.w));
      const targetH = Math.round((targetW / nat.w) * nat.h);
      setLinkedProductId(asset.product_id);
      setProjectTitle(`${asset.title} — Custom`);
      setCanvasWidth(targetW);
      setCanvasHeight(targetH);
      canvas.setDimensions({ width: targetW, height: targetH });
      const img = await FabricImage.fromURL(dataUrl);
      img.scaleToWidth(targetW);
      img.set({ left: 0, top: 0 });
      canvas.clear();
      canvas.backgroundColor = '#FFFFFF';
      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.requestRenderAll();
      fitZoomToStage(targetW, targetH);
      pushHistory();
      syncLayersAndInspector();
      notify(`Loaded "${asset.title}" master into Design Studio.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load product master.', 'error');
    }
  };

  // ================= INSPECTOR & IMAGE FILTER MUTATIONS =================
  const updateSelectedProp = (updater: (obj: FabricObject) => void) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const obj = canvas.getActiveObject();
    if (!obj) return;
    updater(obj);
    obj.setCoords();
    canvas.requestRenderAll();
    pushHistory();
    syncLayersAndInspector();
  };

  const applyImageFilters = (next: {
    brightness: number;
    contrast: number;
    saturation: number;
    exposure: number;
    sharpness: number;
    presetFilter: string;
  }) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const obj = canvas.getActiveObject();
    if (!obj || !(obj instanceof FabricImage)) return;

    const activeFilters = [];
    if (next.brightness !== 0) {
      activeFilters.push(new filters.Brightness({ brightness: next.brightness }));
    }
    if (next.contrast !== 0) {
      activeFilters.push(new filters.Contrast({ contrast: next.contrast }));
    }
    if (next.saturation !== 0) {
      activeFilters.push(new filters.Saturation({ saturation: next.saturation }));
    }
    if (next.exposure !== 1) {
      const g = Math.max(0.2, Math.min(2.2, next.exposure));
      activeFilters.push(new filters.Gamma({ gamma: [g, g, g] }));
    }
    if (next.sharpness > 0) {
      const s = next.sharpness;
      activeFilters.push(
        new filters.Convolute({
          matrix: [0, -s, 0, -s, 1 + 4 * s, -s, 0, -s, 0],
        })
      );
    }

    if (next.presetFilter === 'grayscale') activeFilters.push(new filters.Grayscale());
    else if (next.presetFilter === 'sepia') activeFilters.push(new filters.Sepia());
    else if (next.presetFilter === 'vintage') activeFilters.push(new filters.Vintage());
    else if (next.presetFilter === 'kodachrome') activeFilters.push(new filters.Kodachrome());
    else if (next.presetFilter === 'polaroid') activeFilters.push(new filters.Polaroid());
    else if (next.presetFilter === 'technicolor') activeFilters.push(new filters.Technicolor());
    else if (next.presetFilter === 'vivid') activeFilters.push(new filters.Vibrance({ vibrance: 0.6 }));

    obj.filters = activeFilters;
    obj.applyFilters();
    (obj as unknown as Record<string, unknown>).studioAdjust = next;
    canvas.requestRenderAll();
    pushHistory();
    syncLayersAndInspector();
  };

  // ================= INTERACTIVE CROP TOOL =================
  const startCropMode = () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (cropMode && cropRectRef.current) {
      canvas.remove(cropRectRef.current);
      cropRectRef.current = null;
      setCropMode(false);
      return;
    }
    const rect = new Rect({
      left: Math.round(canvasWidth * 0.12),
      top: Math.round(canvasHeight * 0.12),
      width: Math.round(canvasWidth * 0.76),
      height: Math.round(canvasHeight * 0.76),
      fill: 'rgba(0, 198, 184, 0.12)',
      stroke: '#00C6B8',
      strokeWidth: 4,
      strokeDashArray: [12, 8],
    });
    (rect as unknown as Record<string, unknown>).isCropOverlay = true;
    cropRectRef.current = rect;
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.requestRenderAll();
    setCropMode(true);
  };

  const applyCanvasCrop = async () => {
    const canvas = fabricRef.current;
    const cropOverlay = cropRectRef.current;
    if (!canvas || !cropOverlay) return;
    const left = Math.max(0, Math.round(cropOverlay.left || 0));
    const top = Math.max(0, Math.round(cropOverlay.top || 0));
    const w = Math.max(120, Math.round(cropOverlay.getScaledWidth()));
    const h = Math.max(120, Math.round(cropOverlay.getScaledHeight()));

    canvas.remove(cropOverlay);
    cropRectRef.current = null;
    setCropMode(false);

    const croppedDataUrl = canvas.toDataURL({
      format: 'png',
      left,
      top,
      width: w,
      height: h,
      multiplier: 1,
    });
    const img = await FabricImage.fromURL(croppedDataUrl);
    canvas.clear();
    canvas.backgroundColor = transparentBg ? '' : canvasBg;
    setCanvasWidth(w);
    setCanvasHeight(h);
    canvas.setDimensions({ width: w, height: h });
    img.set({ left: 0, top: 0 });
    canvas.add(img);
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    fitZoomToStage(w, h);
    pushHistory();
    syncLayersAndInspector();
    notify(`Cropped canvas to ${w}×${h}px.`, 'success');
  };

  // ================= REAL AI PROCESSING =================
  const handleRunAiTool = async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (!user) {
      notify('Please sign in to use ATOZ AI Image Tools.', 'info');
      return;
    }
    setAiBusy(true);
    setAiErrorMsg(null);
    try {
      let snapshotDataUrl: string | undefined;
      if (aiOp !== 'generate') {
        const active = canvas.getActiveObject();
        if (active && active instanceof FabricImage) {
          snapshotDataUrl = active.toDataURL({ format: 'png' });
        } else {
          snapshotDataUrl = canvas.toDataURL({
            format: 'png',
            multiplier: Math.min(1, 1280 / Math.max(canvasWidth, canvasHeight)),
          });
        }
      }

      const res = await apiFetch<{
        ok: boolean;
        dataUrl?: string;
        modelUsed: string;
        remainingCredits: number;
      }>('/api/studio/ai-process', {
        method: 'POST',
        body: JSON.stringify({
          operation: aiOp,
          prompt: aiPrompt,
          projectId,
          imageDataUrl: snapshotDataUrl,
          highRes: aiHighRes,
          aspectRatio:
            canvasWidth === canvasHeight
              ? '1:1'
              : canvasWidth > canvasHeight
              ? '16:9'
              : '9:16',
        }),
      });

      setAiCredits(res.remainingCredits);
      if (res.dataUrl) {
        const newImg = await FabricImage.fromURL(res.dataUrl);
        const active = canvas.getActiveObject();
        if (aiOp !== 'generate' && active && active instanceof FabricImage) {
          const targetW = active.getScaledWidth();
          newImg.scaleToWidth(targetW);
          newImg.set({ left: active.left || 0, top: active.top || 0 });
          canvas.remove(active);
          canvas.add(newImg);
          canvas.setActiveObject(newImg);
        } else {
          newImg.scaleToWidth(Math.min(canvasWidth * 0.85, canvasWidth));
          newImg.set({ left: Math.round(canvasWidth * 0.07), top: Math.round(canvasHeight * 0.07) });
          canvas.add(newImg);
          canvas.setActiveObject(newImg);
        }
        canvas.requestRenderAll();
        notify(`AI operation applied (${res.modelUsed}).`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI processing failed.';
      setAiErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiDesignCopy = async () => {
    if (!user) {
      notify('Please sign in to generate AI typography ideas.', 'info');
      return;
    }
    setAiBusy(true);
    setAiErrorMsg(null);
    try {
      const res = await apiFetch<{ text: string; remainingCredits: number }>('/api/studio/ai-process', {
        method: 'POST',
        body: JSON.stringify({
          operation: 'design_copy',
          prompt: aiPrompt || projectTitle,
          projectId,
        }),
      });
      setAiCopyText(res.text);
      setAiCredits(res.remainingCredits);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI copy.';
      setAiErrorMsg(msg);
    } finally {
      setAiBusy(false);
    }
  };

  // ================= REAL MULTI-FORMAT EXPORT ENGINE =================
  const handleExecuteExport = async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      const targetScale = exportScale;
      const outW = Math.round(exportCustomW * targetScale);
      const outH = Math.round(exportCustomH * targetScale);
      const slugBase = projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'atoz-design';

      if (cropRectRef.current) {
        canvas.remove(cropRectRef.current);
        cropRectRef.current = null;
        setCropMode(false);
      }

      let payloadDataUrl = '';
      let svgContent = '';
      let localDownloadName = `${slugBase}.${exportFormat === 'transparent-png' ? 'png' : exportFormat}`;

      const prevBg = canvas.backgroundColor;
      if (exportFormat === 'transparent-png') {
        canvas.backgroundColor = '';
        canvas.requestRenderAll();
      } else if ((exportFormat === 'jpg' || exportFormat === 'jpeg') && !prevBg) {
        canvas.backgroundColor = '#FFFFFF';
        canvas.requestRenderAll();
      }

      const scaleMultiplier = Math.max(0.25, (exportCustomW / canvasWidth) * targetScale);

      if (exportFormat === 'svg') {
        svgContent = canvas.toSVG();
        const blob = new Blob([svgContent], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = localDownloadName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else if (exportFormat === 'pdf') {
        const pngUrl = canvas.toDataURL({ format: 'png', multiplier: Math.min(2, scaleMultiplier) });
        const orientation = outW >= outH ? 'landscape' : 'portrait';
        const pdf = new jsPDF({
          orientation,
          unit: 'px',
          format: [outW, outH],
        });
        pdf.addImage(pngUrl, 'PNG', 0, 0, outW, outH);
        payloadDataUrl = pdf.output('datauristring');
        pdf.save(localDownloadName);
      } else {
        const fmt =
          exportFormat === 'jpg' || exportFormat === 'jpeg'
            ? 'jpeg'
            : exportFormat === 'webp'
            ? 'webp'
            : 'png';
        payloadDataUrl = canvas.toDataURL({
          format: fmt,
          quality: 0.95,
          multiplier: scaleMultiplier,
        });
        const a = document.createElement('a');
        a.href = payloadDataUrl;
        a.download = localDownloadName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      if (exportFormat === 'transparent-png' || (!prevBg && (exportFormat === 'jpg' || exportFormat === 'jpeg'))) {
        canvas.backgroundColor = prevBg;
        canvas.requestRenderAll();
      }

      // Persist project + export history to backend if signed in
      if (user) {
        const savedPid = projectId || (await saveProjectToServer(true));
        if (savedPid) {
          await apiFetch(`/api/studio/projects/${savedPid}/export`, {
            method: 'POST',
            body: JSON.stringify({
              format: exportFormat,
              resolutionScale: targetScale,
              width: outW,
              height: outH,
              dataUrl: exportFormat === 'svg' ? undefined : payloadDataUrl,
              svgContent: exportFormat === 'svg' ? svgContent : undefined,
            }),
          });
        }
      }

      setExportModalOpen(false);
      notify(`Exported ${localDownloadName} (${outW}×${outH}px) successfully.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExporting(false);
    }
  };

  // ================= MONETIZATION UPGRADE =================
  const handleStartUpgrade = async (planType: 'credits_pack' | 'pro_monthly' | 'highres_addon') => {
    try {
      const res = await apiFetch<{
        purchase: {
          id: number;
          planType: string;
          amount: number;
          creditsGranted: number;
          paypalUrl: string;
        };
      }>('/api/studio/monetization/create-order', {
        method: 'POST',
        body: JSON.stringify({ planType }),
      });
      setUpgradeOrder(res.purchase);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start upgrade.', 'error');
    }
  };

  const handleConfirmUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeOrder) return;
    try {
      const res = await apiFetch<{
        profile: { ai_credits: number; studio_plan: string };
      }>('/api/studio/monetization/confirm-paypal', {
        method: 'POST',
        body: JSON.stringify({
          purchaseId: upgradeOrder.id,
          transactionRef: upgradeTxnRef.trim(),
        }),
      });
      setAiCredits(res.profile.ai_credits);
      setStudioPlan(res.profile.studio_plan);
      setUpgradeOrder(null);
      setUpgradeTxnRef('');
      setUpgradeModalOpen(false);
      notify('Studio plan & AI credits unlocked!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  const workspaceBgClass = studioDark
    ? 'bg-[#0B0F19] text-slate-100 border-slate-800'
    : 'bg-slate-100 text-slate-900 border-slate-200';
  const panelBgClass = studioDark
    ? 'bg-[#111827] border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  const stageStyle = useMemo(
    () => ({
      width: `${Math.round(canvasWidth * zoom)}px`,
      height: `${Math.round(canvasHeight * zoom)}px`,
    }),
    [canvasWidth, canvasHeight, zoom]
  );

  if (loadingStudio) {
    return (
      <div className="min-h-screen bg-[#0B0F19] text-white flex flex-col items-center justify-center p-8">
        <div className="w-12 h-12 rounded-2xl bg-[#2B2BD6] flex items-center justify-center animate-pulse mb-4">
          <Wand2 className="w-6 h-6 text-white" />
        </div>
        <h1 className="font-display text-xl font-extrabold">Loading ATOZ Design Studio...</h1>
        <p className="text-xs text-slate-400 mt-1">Preparing canvas, layers, and studio presets</p>
      </div>
    );
  }

  if (accessBlockedReason) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <SeoHead title="ATOZ Design Studio — Create It. Customize It. Download It." description="Browser-based AI image editor and digital product customization studio." />
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#2B2BD6]/10 text-[#2B2BD6] dark:text-[#00C6B8] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            ATOZ Design Studio Access
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {accessBlockedReason}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {!user && (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-bold"
              >
                Sign In to Continue
              </button>
            )}
            {productIdParam && (
              <button
                type="button"
                onClick={() => navigate(`/product/${productIdParam}`)}
                className="px-5 py-2.5 rounded-xl bg-[#00C6B8] text-slate-950 text-sm font-bold"
              >
                View Product & Purchase
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/account/studio')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
            >
              Open My Design Studio
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`${
        isFullscreen ? 'fixed inset-0 z-50' : 'min-h-[calc(100vh-4rem)]'
      } flex flex-col ${workspaceBgClass}`}
    >
      <SeoHead
        title={`${projectTitle} — ATOZ Design Studio`}
        description="Create It. Customize It. Download It. Edit purchased digital products in your browser with ATOZ Design Studio."
      />

      {/* TOP STUDIO BAR */}
      <header className={`border-b px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 ${panelBgClass}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(linkedProductId ? `/product/${linkedProductId}` : '/account/studio')}
            className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1"
            title="Exit Studio"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <div className="hidden md:flex items-center gap-2 pr-2 border-r border-slate-300 dark:border-slate-700">
            <img
              src="/assets/aistudio/Atoz_app_icon_1b4e4c10.png"
              alt="ATOZ"
              className="w-7 h-7 rounded-md"
              referrerPolicy="no-referrer"
            />
            <div className="leading-none">
              <div className="font-display text-xs font-extrabold tracking-tight">ATOZ DESIGN STUDIO</div>
              <div className="text-[10px] text-[#00C6B8] font-semibold">Create It. Customize It. Download It.</div>
            </div>
          </div>

          <input
            type="text"
            value={projectTitle}
            onChange={(e) => {
              setProjectTitle(e.target.value);
              setSaveStatus('unsaved');
            }}
            aria-label="Project title"
            className="px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-[#2B2BD6] bg-transparent font-display text-sm font-bold w-40 sm:w-56 truncate"
          />

          <span className="hidden xl:inline text-[11px] font-mono text-slate-400">
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'unsaved' ? 'Unsaved changes' : 'Saved'}
          </span>
        </div>

        {/* Center Canvas Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Canvas Preset Dimensions"
            value={`${canvasWidth}x${canvasHeight}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              if (w && h) {
                setCanvasWidth(w);
                setCanvasHeight(h);
                fitZoomToStage(w, h);
                setSaveStatus('unsaved');
              }
            }}
            className="hidden lg:block px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-medium"
          >
            <option value={`${canvasWidth}x${canvasHeight}`} className="bg-slate-900 text-white">
              {canvasWidth}×{canvasHeight} px
            </option>
            {CANVAS_PRESETS.map((p) => (
              <option key={p.label} value={`${p.w}x${p.h}`} className="bg-slate-900 text-white">
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!canUndo}
            onClick={() => void handleUndo()}
            title="Undo (Ctrl+Z)"
            className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => void handleRedo()}
            title="Redo (Ctrl+Y)"
            className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="hidden sm:flex items-center gap-1 px-1.5 border-l border-r border-slate-300 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.15, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fitZoomToStage(canvasWidth, canvasHeight)}
              className="text-xs font-mono-tabular px-1.5 py-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
              title="Fit to screen"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            title="Toggle Alignment Grid"
            className={`p-2 rounded-lg ${showGrid ? 'bg-[#2B2BD6] text-white' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'}`}
          >
            <Grid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setStudioDark((d) => !d)}
            title="Toggle Studio Theme"
            className="p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            {studioDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            title="Toggle Fullscreen"
            className="hidden sm:inline-flex p-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUpgradeModalOpen(true)}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4B400]/15 border border-[#F4B400]/40 text-[#F4B400] text-xs font-bold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {studioPlan === 'pro' ? 'PRO UNLIMITED' : `${aiCredits} AI Credits`}
          </button>

          {user && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveProjectToServer(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-800 text-xs font-bold"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{saving ? 'Saving' : 'Save'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const canvas = fabricRef.current;
              if (!canvas) return;
              setPreviewSnapshotUrl(canvas.toDataURL({ format: 'png', multiplier: Math.min(1, 960 / canvasWidth) }));
              setPreviewModalOpen(true);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200/50 dark:hover:bg-slate-800 text-xs font-bold"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 text-xs font-extrabold shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            Download / Export
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE BODY */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT TOOL RAIL + PANEL */}
        <div className={`flex lg:flex-row flex-col border-b lg:border-b-0 lg:border-r ${panelBgClass} lg:w-80 shrink-0`}>
          {/* Icon Rail */}
          <div className="flex lg:flex-col items-center justify-around lg:justify-start gap-1 p-1.5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 lg:w-16 overflow-x-auto">
            {(
              [
                { id: 'templates', label: 'Templates', icon: LayoutTemplate },
                { id: 'uploads', label: 'Uploads', icon: Upload },
                { id: 'text', label: 'Text', icon: Type },
                { id: 'elements', label: 'Elements', icon: Shapes },
                { id: 'backgrounds', label: 'Bg', icon: Palette },
                { id: 'ai', label: 'AI Tools', icon: Sparkles },
                { id: 'layers', label: 'Layers', icon: Layers },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`flex flex-col items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[10px] font-semibold transition-colors shrink-0 ${
                  leftTab === t.id
                    ? 'bg-[#2B2BD6] text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <t.icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Tool Panel Content */}
          <div className="flex-1 p-3.5 overflow-y-auto max-h-64 lg:max-h-none space-y-4">
            {leftTab === 'templates' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                    Starter Editable Templates
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => void loadTemplateOnCanvas(tpl)}
                        className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-[#2B2BD6] transition-colors"
                      >
                        <img
                          src={tpl.thumbnail_url}
                          alt={tpl.name}
                          className="w-full h-20 object-cover bg-slate-800"
                          referrerPolicy="no-referrer"
                        />
                        <div className="p-2">
                          <p className="text-[11px] font-bold truncate">{tpl.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {tpl.width}×{tpl.height}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {purchasedAssets.length > 0 && (
                  <div>
                    <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#00C6B8] mb-2">
                      My Purchased Designs ({purchasedAssets.length})
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      {purchasedAssets.map((pa) => (
                        <button
                          key={pa.product_id}
                          type="button"
                          onClick={() => void loadPurchasedProductOnCanvas(pa)}
                          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-[#00C6B8]"
                        >
                          <img
                            src={pa.thumbnail_url}
                            alt={pa.title}
                            className="w-full h-20 object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="p-2">
                            <p className="text-[11px] font-bold truncate">{pa.title}</p>
                            <p className="text-[10px] text-slate-400">{pa.file_format}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'uploads' && (
              <div className="space-y-3">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Upload Your Images & Logos
                </h3>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageFileUpload(f, false);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={replaceImgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageFileUpload(f, true);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-[#2B2BD6]/50 hover:border-[#2B2BD6] bg-[#2B2BD6]/5 flex flex-col items-center gap-2 text-center"
                >
                  <Upload className="w-6 h-6 text-[#2B2BD6]" />
                  <span className="text-xs font-bold">Upload Photo, Logo or Sticker</span>
                  <span className="text-[10px] text-slate-400">PNG, JPG, WEBP, SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => replaceImgInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace Selected Canvas Image
                </button>
              </div>
            )}

            {leftTab === 'text' && (
              <div className="space-y-3">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Typography Blocks
                </h3>
                <button
                  type="button"
                  onClick={() => addTextLayer('heading')}
                  className="w-full text-left px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#2B2BD6] hover:text-white transition-colors"
                >
                  <div className="font-display text-lg font-extrabold">Add Heading</div>
                  <div className="text-[10px] opacity-75">Bold hero display typography</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextLayer('subheading')}
                  className="w-full text-left px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#2B2BD6] hover:text-white transition-colors"
                >
                  <div className="font-display text-sm font-bold">Add Subheading</div>
                  <div className="text-[10px] opacity-75">Accent section label</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextLayer('body')}
                  className="w-full text-left px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#2B2BD6] hover:text-white transition-colors"
                >
                  <div className="text-xs font-medium">Add Body Copy</div>
                </button>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-[#00C6B8]">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Headline & Palette Ideas
                  </div>
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Topic (e.g. Summer Coffee Drop)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void handleAiDesignCopy()}
                    className="w-full py-2 rounded-lg bg-[#2B2BD6] text-white text-xs font-bold"
                  >
                    {aiBusy ? 'Thinking...' : 'Suggest Headlines'}
                  </button>
                  {aiCopyText && (
                    <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-200 text-[11px] whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {aiCopyText}
                    </pre>
                  )}
                </div>
              </div>
            )}

            {leftTab === 'elements' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                    Shapes & Containers
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { k: 'rect', label: 'Square' },
                        { k: 'rounded', label: 'Card' },
                        { k: 'circle', label: 'Circle' },
                        { k: 'triangle', label: 'Triangle' },
                        { k: 'star', label: 'Star' },
                        { k: 'line', label: 'Line' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.k}
                        type="button"
                        onClick={() => addShape(s.k)}
                        className="px-2 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-[#2B2BD6] text-[11px] font-semibold"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                    Stickers, Badges & Watermarks
                  </h3>
                  <div className="space-y-2">
                    {STICKER_SVGS.map((st) => (
                      <button
                        key={st.name}
                        type="button"
                        onClick={() => void addStickerSvg(st.svg)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#00C6B8] text-left"
                      >
                        <div
                          className="w-8 h-8 shrink-0 flex items-center justify-center"
                          dangerouslySetInnerHTML={{ __html: st.svg }}
                        />
                        <span className="text-xs font-semibold truncate">{st.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {leftTab === 'backgrounds' && (
              <div className="space-y-4">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Canvas Background
                </h3>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => {
                      setTransparentBg(e.target.checked);
                      setSaveStatus('unsaved');
                    }}
                    className="accent-[#00C6B8]"
                  />
                  Transparent Background (PNG Export)
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setTransparentBg(false);
                        setCanvasBg(hex);
                        setSaveStatus('unsaved');
                      }}
                      className="w-8 h-8 rounded-lg border border-slate-400/50"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
                <label className="block text-xs font-semibold">
                  Custom Hex Color
                  <input
                    type="color"
                    value={canvasBg}
                    onChange={(e) => {
                      setTransparentBg(false);
                      setCanvasBg(e.target.value);
                      setSaveStatus('unsaved');
                    }}
                    className="mt-1 w-full h-9 rounded cursor-pointer"
                  />
                </label>
              </div>
            )}

            {leftTab === 'ai' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#00C6B8]">
                    Gemini AI Image Tools
                  </h3>
                  <span className="text-[11px] font-bold text-[#F4B400]">{aiCredits} credits</span>
                </div>

                {studioConfig && !studioConfig.aiReady && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 leading-snug">
                    Gemini AI image processing activates automatically once a billing-enabled <code>GEMINI_API_KEY</code> is added in AI Studio Settings &gt; Secrets. Manual editing tools work 100% right now.
                  </div>
                )}

                <label className="block text-xs font-semibold">
                  Operation
                  <select
                    value={aiOp}
                    onChange={(e) => setAiOp(e.target.value as typeof aiOp)}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 text-white text-xs"
                  >
                    <option value="remove_bg">AI Background Remover</option>
                    <option value="replace_bg">AI Background Replacement</option>
                    <option value="enhance">AI Image Enhancer</option>
                    <option value="upscale">AI Upscale (Sharp 2K Detail)</option>
                    <option value="remove_object">AI Object Removal</option>
                    <option value="replace_object">AI Object Replacement</option>
                    <option value="restore">AI Photo Restoration</option>
                    <option value="expand">AI Image Expand / Outpaint</option>
                    <option value="generate">Text-to-Image Generator</option>
                    <option value="img2img">Image-to-Image Transform</option>
                    <option value="custom_prompt">Custom AI Prompt Edit</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold">
                  Prompt / Instructions
                  <textarea
                    rows={3}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Describe background, object to remove/replace, style, or image to generate..."
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={aiHighRes}
                    onChange={(e) => setAiHighRes(e.target.checked)}
                    className="accent-[#00C6B8]"
                  />
                  2K High-Resolution Mode (2 credits)
                </label>

                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleRunAiTool()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#2B2BD6] hover:bg-[#2222B5] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {aiBusy ? 'Processing with Gemini AI...' : 'Run AI Edit'}
                </button>

                {aiErrorMsg && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-300">
                    {aiErrorMsg}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setUpgradeModalOpen(true)}
                  className="w-full py-2 px-3 rounded-lg border border-[#F4B400]/40 text-[#F4B400] text-[11px] font-bold"
                >
                  Buy AI Credits Pack or Studio Pro
                </button>
              </div>
            )}

            {leftTab === 'layers' && (
              <div className="space-y-2">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Canvas Layers ({layers.length})
                </h3>
                {layers.length === 0 ? (
                  <p className="text-xs text-slate-400">No layers yet. Add text, shapes, or upload an image.</p>
                ) : (
                  layers.map((layer) => (
                    <div
                      key={layer.index}
                      onClick={() => {
                        const canvas = fabricRef.current;
                        if (!canvas) return;
                        const objs = canvas.getObjects().filter((o) => !(o as unknown as Record<string, unknown>).isCropOverlay);
                        const obj = objs[layer.index];
                        if (obj) {
                          canvas.setActiveObject(obj);
                          canvas.requestRenderAll();
                          syncLayersAndInspector();
                        }
                      }}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-[#2B2BD6] cursor-pointer text-xs"
                    >
                      <span className="truncate font-medium">{layer.label}</span>
                      {layer.locked && <Lock className="w-3 h-3 text-[#F4B400] shrink-0" />}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* CENTER INTERACTIVE CANVAS STAGE */}
        <main
          ref={stageContainerRef}
          className="flex-1 relative overflow-auto flex items-center justify-center p-6 sm:p-10 bg-slate-200/70 dark:bg-[#070A12]"
        >
          {cropMode && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-slate-950 text-white border border-[#00C6B8] shadow-xl flex items-center gap-3 text-xs">
              <span className="font-bold text-[#00C6B8]">Crop Mode:</span>
              <span>Drag corners of the teal frame</span>
              <button
                type="button"
                onClick={() => void applyCanvasCrop()}
                className="px-3 py-1 rounded-lg bg-[#00C6B8] text-slate-950 font-extrabold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Apply Crop
              </button>
              <button
                type="button"
                onClick={startCropMode}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 font-semibold"
              >
                Cancel
              </button>
            </div>
          )}

          <div
            className="relative shadow-2xl border border-slate-300 dark:border-slate-700"
            style={{
              ...stageStyle,
              backgroundImage: transparentBg
                ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                : undefined,
              backgroundSize: transparentBg ? '20px 20px' : undefined,
              backgroundPosition: transparentBg ? '0 0, 0 10px, 10px -10px, -10px 0' : undefined,
            }}
          >
            <div
              style={{
                width: canvasWidth,
                height: canvasHeight,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              <canvas ref={canvasElRef} />
            </div>

            {showGrid && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(43,43,214,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(43,43,214,0.18) 1px, transparent 1px)',
                  backgroundSize: '33.333% 33.333%',
                }}
              />
            )}
          </div>
        </main>

        {/* RIGHT INSPECTOR PANEL */}
        <aside className={`border-t lg:border-t-0 lg:border-l w-full lg:w-72 shrink-0 p-3.5 overflow-y-auto space-y-4 ${panelBgClass}`}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#00C6B8]" />
              {inspector.hasObject ? `${inspector.type} Properties` : 'Canvas & Quick Actions'}
            </h2>
            <button
              type="button"
              onClick={startCropMode}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${
                cropMode ? 'bg-[#00C6B8] text-slate-950' : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              <Crop className="w-3 h-3" /> Crop
            </button>
          </div>

          {!inspector.hasObject ? (
            <div className="space-y-3 text-xs text-slate-400">
              <p>Click any element on the canvas to adjust size, rotation, typography, filters, borders, or shadows.</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  Width (px)
                  <input
                    type="number"
                    min={200}
                    max={6000}
                    value={canvasWidth}
                    onChange={(e) => setCanvasWidth(Math.max(200, Number(e.target.value) || 1080))}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                </label>
                <label className="block">
                  Height (px)
                  <input
                    type="number"
                    min={200}
                    max={6000}
                    value={canvasHeight}
                    onChange={(e) => setCanvasHeight(Math.max(200, Number(e.target.value) || 1080))}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div key={selectedTick} className="space-y-4 text-xs">
              {/* Quick Object Actions */}
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  title="Bring Forward"
                  onClick={() =>
                    updateSelectedProp((o) => {
                      fabricRef.current?.bringObjectForward(o);
                    })
                  }
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 flex justify-center"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Send Backward"
                  onClick={() =>
                    updateSelectedProp((o) => {
                      fabricRef.current?.sendObjectBackwards(o);
                    })
                  }
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 flex justify-center"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Flip Horizontal"
                  onClick={() => updateSelectedProp((o) => o.set('flipX', !o.flipX))}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 flex justify-center"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Flip Vertical"
                  onClick={() => updateSelectedProp((o) => o.set('flipY', !o.flipY))}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 flex justify-center"
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Duplicate Layer"
                  onClick={async () => {
                    const canvas = fabricRef.current;
                    const active = canvas?.getActiveObject();
                    if (!canvas || !active) return;
                    const cloned = await active.clone();
                    cloned.set({ left: (active.left || 0) + 28, top: (active.top || 0) + 28 });
                    canvas.add(cloned);
                    canvas.setActiveObject(cloned);
                    canvas.requestRenderAll();
                  }}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 flex justify-center"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={inspector.locked ? 'Unlock' : 'Lock'}
                  onClick={() =>
                    updateSelectedProp((o) => {
                      const nextLock = !(o.lockMovementX && o.lockMovementY);
                      o.set({
                        lockMovementX: nextLock,
                        lockMovementY: nextLock,
                        lockScalingX: nextLock,
                        lockScalingY: nextLock,
                        lockRotation: nextLock,
                      });
                    })
                  }
                  className={`p-2 rounded-lg border flex justify-center ${
                    inspector.locked ? 'border-[#F4B400] text-[#F4B400]' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {inspector.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  title="Delete Element"
                  onClick={() => {
                    const canvas = fabricRef.current;
                    const active = canvas?.getActiveObject();
                    if (!canvas || !active) return;
                    canvas.remove(active);
                    canvas.discardActiveObject();
                    canvas.requestRenderAll();
                  }}
                  className="col-span-2 p-2 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 flex items-center justify-center gap-1 font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>

              {/* Transform & Opacity */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    X Position
                    <input
                      type="number"
                      value={inspector.left}
                      onChange={(e) => updateSelectedProp((o) => o.set('left', Number(e.target.value) || 0))}
                      className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </label>
                  <label>
                    Y Position
                    <input
                      type="number"
                      value={inspector.top}
                      onChange={(e) => updateSelectedProp((o) => o.set('top', Number(e.target.value) || 0))}
                      className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </label>
                </div>
                <label className="block">
                  Rotation ({inspector.angle}°)
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={inspector.angle}
                    onChange={(e) => updateSelectedProp((o) => o.rotate(Number(e.target.value)))}
                    className="w-full accent-[#2B2BD6]"
                  />
                </label>
                <label className="block">
                  Opacity ({Math.round(inspector.opacity * 100)}%)
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={inspector.opacity}
                    onChange={(e) => updateSelectedProp((o) => o.set('opacity', Number(e.target.value)))}
                    className="w-full accent-[#00C6B8]"
                  />
                </label>
              </div>

              {/* Typography Controls */}
              {(inspector.type === 'textbox' || inspector.type === 'i-text' || inspector.type === 'text') && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="font-bold text-[#00C6B8]">Typography</p>
                  <textarea
                    rows={2}
                    value={inspector.textValue}
                    onChange={(e) => updateSelectedProp((o) => (o as IText).set('text', e.target.value))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                  <select
                    value={inspector.fontFamily}
                    onChange={(e) => updateSelectedProp((o) => (o as IText).set('fontFamily', e.target.value))}
                    className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-900 text-white"
                  >
                    {FONT_FAMILIES.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      Size
                      <input
                        type="number"
                        min={10}
                        max={280}
                        value={inspector.fontSize}
                        onChange={(e) => updateSelectedProp((o) => (o as IText).set('fontSize', Number(e.target.value) || 24))}
                        className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                      />
                    </label>
                    <label>
                      Text Color
                      <input
                        type="color"
                        value={inspector.fill}
                        onChange={(e) => updateSelectedProp((o) => o.set('fill', e.target.value))}
                        className="mt-1 w-full h-7 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedProp((o) =>
                          (o as IText).set('fontWeight', inspector.fontWeight === 'bold' || inspector.fontWeight === '800' ? 'normal' : 'bold')
                        )
                      }
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedProp((o) =>
                          (o as IText).set('fontStyle', inspector.fontStyle === 'italic' ? 'normal' : 'italic')
                        )
                      }
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedProp((o) => (o as IText).set('underline', !inspector.underline))}
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedProp((o) => (o as IText).set('textAlign', 'left'))}
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedProp((o) => (o as IText).set('textAlign', 'center'))}
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelectedProp((o) => (o as IText).set('textAlign', 'right'))}
                      className="p-1.5 rounded border border-slate-300 dark:border-slate-700"
                    >
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Image Adjustments & Filters */}
              {inspector.type === 'image' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#00C6B8]">Image Adjustments</span>
                    <button
                      type="button"
                      onClick={() =>
                        applyImageFilters({
                          brightness: 0,
                          contrast: 0,
                          saturation: 0,
                          exposure: 1,
                          sharpness: 0,
                          presetFilter: 'none',
                        })
                      }
                      className="text-[10px] underline text-slate-400"
                    >
                      Reset
                    </button>
                  </div>
                  {(
                    [
                      { key: 'brightness', label: 'Brightness', min: -0.6, max: 0.6, step: 0.05 },
                      { key: 'contrast', label: 'Contrast', min: -0.6, max: 0.6, step: 0.05 },
                      { key: 'saturation', label: 'Saturation', min: -1, max: 1, step: 0.05 },
                      { key: 'exposure', label: 'Exposure', min: 0.4, max: 1.8, step: 0.05 },
                      { key: 'sharpness', label: 'Sharpness', min: 0, max: 0.8, step: 0.1 },
                    ] as const
                  ).map((slider) => (
                    <label key={slider.key} className="block">
                      {slider.label}
                      <input
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        step={slider.step}
                        value={inspector[slider.key]}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          applyImageFilters({
                            brightness: inspector.brightness,
                            contrast: inspector.contrast,
                            saturation: inspector.saturation,
                            exposure: inspector.exposure,
                            sharpness: inspector.sharpness,
                            presetFilter: inspector.presetFilter,
                            [slider.key]: val,
                          });
                        }}
                        className="w-full accent-[#2B2BD6]"
                      />
                    </label>
                  ))}

                  <label className="block">
                    Artistic Filters
                    <select
                      value={inspector.presetFilter}
                      onChange={(e) =>
                        applyImageFilters({
                          brightness: inspector.brightness,
                          contrast: inspector.contrast,
                          saturation: inspector.saturation,
                          exposure: inspector.exposure,
                          sharpness: inspector.sharpness,
                          presetFilter: e.target.value,
                        })
                      }
                      className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-900 text-white"
                    >
                      <option value="none">Original</option>
                      <option value="vivid">Vivid Studio</option>
                      <option value="vintage">Vintage Film</option>
                      <option value="kodachrome">Kodachrome</option>
                      <option value="polaroid">Polaroid</option>
                      <option value="technicolor">Technicolor</option>
                      <option value="sepia">Warm Sepia</option>
                      <option value="grayscale">Black &amp; White</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={() => replaceImgInputRef.current?.click()}
                    className="w-full py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Replace Image
                  </button>
                </div>
              )}

              {/* Fill, Border & Shadow */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="font-bold">Border &amp; Shadow</p>
                {inspector.type !== 'image' && (
                  <label className="flex items-center justify-between">
                    <span>Fill Color</span>
                    <input
                      type="color"
                      value={inspector.fill}
                      onChange={(e) => updateSelectedProp((o) => o.set('fill', e.target.value))}
                      className="w-9 h-7 rounded cursor-pointer"
                    />
                  </label>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label>
                    Border Color
                    <input
                      type="color"
                      value={inspector.stroke}
                      onChange={(e) => updateSelectedProp((o) => o.set('stroke', e.target.value))}
                      className="mt-1 w-full h-7 rounded cursor-pointer"
                    />
                  </label>
                  <label>
                    Border px
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={inspector.strokeWidth}
                      onChange={(e) => updateSelectedProp((o) => o.set('strokeWidth', Number(e.target.value) || 0))}
                      className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inspector.hasShadow}
                    onChange={(e) =>
                      updateSelectedProp((o) => {
                        o.set(
                          'shadow',
                          e.target.checked
                            ? new Shadow({ color: 'rgba(0,0,0,0.4)', blur: 20, offsetX: 0, offsetY: 10 })
                            : null
                        );
                      })
                    }
                    className="accent-[#2B2BD6]"
                  />
                  Drop Shadow
                </label>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* PREVIEW MODAL */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full rounded-2xl bg-[#111827] border border-slate-800 p-5 space-y-4 text-white">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Live Design Preview</h3>
              <button type="button" onClick={() => setPreviewModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex justify-center bg-slate-950 rounded-xl p-4">
              <img src={previewSnapshotUrl} alt="Design preview" className="max-h-[62vh] object-contain rounded" />
            </div>
          </div>
        </div>
      )}

      {/* EXPORT / DOWNLOAD MODAL */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Export &amp; Download Design
              </h3>
              <button type="button" onClick={() => setExportModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block font-semibold">
                File Format
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as typeof exportFormat)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                >
                  <option value="png" className="bg-slate-900 text-white">PNG — High Quality Raster</option>
                  <option value="transparent-png" className="bg-slate-900 text-white">Transparent PNG — No Background</option>
                  <option value="jpg" className="bg-slate-900 text-white">JPG — Compact Shareable Image</option>
                  <option value="jpeg" className="bg-slate-900 text-white">JPEG — Standard Print Photo</option>
                  <option value="webp" className="bg-slate-900 text-white">WEBP — Modern Web Optimized</option>
                  <option value="pdf" className="bg-slate-900 text-white">PDF — Print-Ready Document</option>
                  <option value="svg" className="bg-slate-900 text-white">SVG — Scalable Vector Format</option>
                </select>
              </label>

              <label className="block font-semibold">
                Resolution Multiplier
                <select
                  value={exportScale}
                  onChange={(e) => setExportScale(Number(e.target.value) as 1 | 2 | 4)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                >
                  <option value={1} className="bg-slate-900 text-white">1x Original ({exportCustomW}×{exportCustomH}px)</option>
                  <option value={2} className="bg-slate-900 text-white">2x High-Res ({exportCustomW * 2}×{exportCustomH * 2}px)</option>
                  <option value={4} className="bg-slate-900 text-white">4x Ultra Print ({exportCustomW * 4}×{exportCustomH * 4}px)</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="font-semibold">
                  Base Width (px)
                  <input
                    type="number"
                    min={100}
                    max={6000}
                    value={exportCustomW}
                    onChange={(e) => setExportCustomW(Math.max(100, Number(e.target.value) || canvasWidth))}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
                <label className="font-semibold">
                  Base Height (px)
                  <input
                    type="number"
                    min={100}
                    max={6000}
                    value={exportCustomH}
                    onChange={(e) => setExportCustomH(Math.max(100, Number(e.target.value) || canvasHeight))}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExecuteExport()}
              className="w-full py-3 px-5 rounded-xl bg-[#00C6B8] hover:bg-[#00b0a3] text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Rendering & Exporting...' : `Download ${exportFormat.toUpperCase()}`}
            </button>
          </div>
        </div>
      )}

      {/* MONETIZATION / AI CREDITS / STUDIO PRO MODAL */}
      {upgradeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  ATOZ Studio AI Credits &amp; Pro Plan
                </h3>
                <p className="text-xs text-slate-500">
                  Balance: <strong>{aiCredits} AI Credits</strong> · Plan: <strong className="uppercase">{studioPlan}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setUpgradeModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!upgradeOrder ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void handleStartUpgrade('credits_pack')}
                  className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#2B2BD6] flex items-center justify-between text-left"
                >
                  <div>
                    <div className="font-display font-bold text-sm">{studioConfig?.creditsPackAmount || 50} AI Editing Credits Pack</div>
                    <div className="text-xs text-slate-500">Background removal, upscale &amp; generative edits</div>
                  </div>
                  <span className="font-extrabold text-[#2B2BD6] dark:text-[#00C6B8]">
                    ${(studioConfig?.creditsPackPrice || 9.99).toFixed(2)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartUpgrade('pro_monthly')}
                  className="w-full p-4 rounded-xl border-2 border-[#2B2BD6] bg-[#2B2BD6]/5 flex items-center justify-between text-left"
                >
                  <div>
                    <div className="font-display font-bold text-sm">ATOZ Studio Pro Monthly</div>
                    <div className="text-xs text-slate-500">Unlimited AI editing tools + 200 bonus credits + 4K export</div>
                  </div>
                  <span className="font-extrabold text-[#2B2BD6] dark:text-[#00C6B8]">
                    ${(studioConfig?.proMonthlyPrice || 14.99).toFixed(2)}/mo
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStartUpgrade('highres_addon')}
                  className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#00C6B8] flex items-center justify-between text-left"
                >
                  <div>
                    <div className="font-display font-bold text-sm">4K Ultra Print Export Add-On + 15 Credits</div>
                    <div className="text-xs text-slate-500">Includes Print PDF, SVG &amp; extra AI generation balance</div>
                  </div>
                  <span className="font-extrabold text-[#2B2BD6] dark:text-[#00C6B8]">
                    ${(studioConfig?.highResAddonPrice || 4.99).toFixed(2)}
                  </span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmUpgrade} className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-sm">
                    <span>Total Due</span>
                    <span>${upgradeOrder.amount.toFixed(2)} USD</span>
                  </div>
                  <a
                    href={upgradeOrder.paypalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-[#F4B400] text-slate-950 font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" />
                    Pay with PayPal
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={upgradeTxnRef}
                    onChange={(e) => setUpgradeTxnRef(e.target.value)}
                    placeholder="Enter PayPal Transaction ID"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#00C6B8] text-slate-950 text-xs font-extrabold"
                  >
                    Confirm
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
