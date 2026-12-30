'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { submitOrder } from '../lib/api';
import {
  calculateClientOrderPricing,
  Category,
  ControllerSubtype,
  FinishType,
  InstallationOption,
  LaptopSurface,
  formatCurrency,
} from '../lib/pricing';
import BrandedLogo from './BrandedLogo';
import LaptopPreviewModal from './LaptopPreviewModal';
import ReceiptModal from './ReceiptModal';

const CATEGORY_OPTIONS: { value: Category; label: string; icon: string }[] = [
  { value: 'laptop', label: 'Laptop', icon: 'bx-laptop' },
  { value: 'phone', label: 'Phone', icon: 'bx-mobile-alt' },
  { value: 'controller', label: 'Controller', icon: 'bx-joystick' },
  { value: 'others', label: 'Others', icon: 'bx-devices' },
];

const LAPTOP_SURFACES: { value: LaptopSurface; label: string }[] = [
  { value: 'top-lid', label: 'Top Lid' },
  { value: 'keyboard-deck', label: 'Keyboard Deck' },
  { value: 'bottom-base', label: 'Bottom Base' },
];

const CONTROLLER_SUBTYPES: { value: ControllerSubtype; label: string }[] = [
  { value: 'ps3', label: 'PS3' },
  { value: 'ps4', label: 'PS4' },
];

const ARTWORK_CATALOG = [
  { value: 'abstract-wave', label: 'Abstract Wave' },
  { value: 'neon-grid', label: 'Neon Grid' },
  { value: 'safari-print', label: 'Safari Print' },
];

const DEFAULT_LAPTOP_FINISHES: Record<LaptopSurface, FinishType> = {
  'top-lid': 'standard',
  'keyboard-deck': 'standard',
  'bottom-base': 'standard',
};

const getFinishLabel = (finish: FinishType) => (finish === 'shiny-stones' ? 'Shiny Stones' : 'Classic');

const DEFAULT_LAPTOP_TEXTS: Record<LaptopSurface, string> = {
  'top-lid': '',
  'keyboard-deck': '',
  'bottom-base': '',
};

const DEFAULT_LAPTOP_CATALOG: Record<LaptopSurface, string> = {
  'top-lid': '',
  'keyboard-deck': '',
  'bottom-base': '',
};

type SurfaceDesign = {
  previewUrl: string;
};

const DEFAULT_LAPTOP_DESIGNS: Record<LaptopSurface, SurfaceDesign> = {
  'top-lid': { previewUrl: '' },
  'keyboard-deck': { previewUrl: '' },
  'bottom-base': { previewUrl: '' },
};

export type ReceiptData = {
  orderId: string;
  clientName: string;
  deviceModel: string;
  date: string;
  category: string;
  lineItems: Array<{ label: string; price: number }>;
  totalPrice: number;
  surfacePreviews?: Array<{ label: string; previewUrl: string; text?: string }>;
};

type ClientBuilderProps = {
  onReceiptOpen: (receipt: ReceiptData) => void;
  onPriceChange?: (price: number | null) => void;
  onLineItemsChange?: (lineItems: Array<{ label: string; price: number }>) => void;
  onStepChange?: (step: number) => void;
  onHelpOpen: () => void;
  onCatalogOpen: (surface: LaptopSurface | 'phone') => void;
  catalogSelection: { surface: LaptopSurface | 'phone'; imageUrl: string } | null;
  onSubmittingChange?: (isSubmitting: boolean) => void;
  onCustomerDetailsChange?: (details: { name: string; phone: string; category: string }) => void;
};

export default function ClientBuilder({ onReceiptOpen, onPriceChange, onLineItemsChange, onStepChange, onHelpOpen, onCatalogOpen, catalogSelection, onSubmittingChange, onCustomerDetailsChange }: ClientBuilderProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>('forward');
  const [clientName, setClientName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [laptopModel, setLaptopModel] = useState('');
  const [category, setCategory] = useState<Category>('laptop');
  const [itemName, setItemName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [laptopSelectedSurfaces, setLaptopSelectedSurfaces] = useState<LaptopSurface[]>(['top-lid', 'keyboard-deck', 'bottom-base']);
  const [laptopFinishes, setLaptopFinishes] = useState<Record<LaptopSurface, FinishType>>(DEFAULT_LAPTOP_FINISHES);
  const [laptopTexts, setLaptopTexts] = useState<Record<LaptopSurface, string>>(DEFAULT_LAPTOP_TEXTS);
  const [laptopArtworkCatalog, setLaptopArtworkCatalog] = useState<Record<LaptopSurface, string>>(DEFAULT_LAPTOP_CATALOG);
  const [laptopArtworkFiles, setLaptopArtworkFiles] = useState<Record<LaptopSurface, File | null>>({
    'top-lid': null,
    'keyboard-deck': null,
    'bottom-base': null,
  });
  const [laptopArtworkMode, setLaptopArtworkMode] = useState<Record<LaptopSurface, 'upload' | 'catalog'>>({
    'top-lid': 'catalog',
    'keyboard-deck': 'catalog',
    'bottom-base': 'catalog',
  });
  const [surfaceDesigns, setSurfaceDesigns] = useState<Record<LaptopSurface, SurfaceDesign>>(DEFAULT_LAPTOP_DESIGNS);
  const uploadPreviewUrlsRef = useRef<Record<LaptopSurface, string>>({
    'top-lid': '',
    'keyboard-deck': '',
    'bottom-base': '',
  });
  const [laptopInstallOption, setLaptopInstallOption] = useState<InstallationOption>('professional');

  // Phase 3: Per-surface design source mode
  const [surfaceDesignSourceMode, setSurfaceDesignSourceMode] = useState<Record<LaptopSurface, 'upload' | 'gallery' | 'color' | null>>({
    'top-lid': null,
    'keyboard-deck': null,
    'bottom-base': null,
  });
  const [surfaceColorDesignType, setSurfaceColorDesignType] = useState<Record<LaptopSurface, 'solid' | 'gradient'>>({
    'top-lid': 'solid',
    'keyboard-deck': 'solid',
    'bottom-base': 'solid',
  });
  const [surfaceSolidColor, setSurfaceSolidColor] = useState<Record<LaptopSurface, string>>({
    'top-lid': '#ffffff',
    'keyboard-deck': '#ffffff',
    'bottom-base': '#ffffff',
  });
  const [surfaceGradientColor1, setSurfaceGradientColor1] = useState<Record<LaptopSurface, string>>({
    'top-lid': '#000000',
    'keyboard-deck': '#000000',
    'bottom-base': '#000000',
  });
  const [surfaceGradientColor2, setSurfaceGradientColor2] = useState<Record<LaptopSurface, string>>({
    'top-lid': '#ffffff',
    'keyboard-deck': '#ffffff',
    'bottom-base': '#ffffff',
  });
  const [surfaceGradientDirection, setSurfaceGradientDirection] = useState<Record<LaptopSurface, 'left' | 'top-left' | 'top' | 'top-right' | 'right'>>({
    'top-lid': 'right',
    'keyboard-deck': 'right',
    'bottom-base': 'right',
  });
  const [surfaceUploadedFile, setSurfaceUploadedFile] = useState<Record<LaptopSurface, File | null>>({
    'top-lid': null,
    'keyboard-deck': null,
    'bottom-base': null,
  });
  const [surfaceSelectedGalleryUrl, setSurfaceSelectedGalleryUrl] = useState<Record<LaptopSurface, string>>({
    'top-lid': '',
    'keyboard-deck': '',
    'bottom-base': '',
  });

  const [phoneModel, setPhoneModel] = useState('');
  const [phoneArtworkCatalog, setPhoneArtworkCatalog] = useState('');
  const [phoneArtworkFile, setPhoneArtworkFile] = useState<File | null>(null);
  const [phoneDesignSourceMode, setPhoneDesignSourceMode] = useState<'upload' | 'gallery' | 'color' | null>('gallery');
  const [phoneColorDesignType, setPhoneColorDesignType] = useState<'solid' | 'gradient'>('solid');
  const [phoneSolidColor, setPhoneSolidColor] = useState('#ffffff');
  const [phoneGradientColor1, setPhoneGradientColor1] = useState('#000000');
  const [phoneGradientColor2, setPhoneGradientColor2] = useState('#ffffff');
  const [phoneGradientDirection, setPhoneGradientDirection] = useState<'left' | 'top-left' | 'top' | 'top-right' | 'right'>('right');
  const [phoneDesignPreviewUrl, setPhoneDesignPreviewUrl] = useState('');
  const [phoneCustomText, setPhoneCustomText] = useState('');
  const [phoneInstallOption, setPhoneInstallOption] = useState<InstallationOption>('professional');

  const [controllerSubtype, setControllerSubtype] = useState<ControllerSubtype>('ps3');
  const [controllerDesignSourceMode, setControllerDesignSourceMode] = useState<'upload' | 'gallery' | 'color' | null>(null);
  const [controllerArtworkCatalog, setControllerArtworkCatalog] = useState('');
  const [controllerArtworkFile, setControllerArtworkFile] = useState<File | null>(null);
  const [controllerColorDesignType, setControllerColorDesignType] = useState<'solid' | 'gradient'>('solid');
  const [controllerSolidColor, setControllerSolidColor] = useState('#ffffff');
  const [controllerGradientColor1, setControllerGradientColor1] = useState('#000000');
  const [controllerGradientColor2, setControllerGradientColor2] = useState('#ffffff');
  const [controllerGradientDirection, setControllerGradientDirection] = useState<'left' | 'top-left' | 'top' | 'top-right' | 'right'>('right');
  const [controllerDesignPreviewUrl, setControllerDesignPreviewUrl] = useState('');
  const [controllerGamerTag, setControllerGamerTag] = useState('');
  const [controllerInstallOption, setControllerInstallOption] = useState<InstallationOption>('professional');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<string | null>(null);
  const [submissionType, setSubmissionType] = useState<'success' | 'error' | null>(null);
  const [customerValidation, setCustomerValidation] = useState({ name: false, phone: false });
  const [customerTouched, setCustomerTouched] = useState({ name: false, phone: false });
  const [hasStartedSelection, setHasStartedSelection] = useState(false);
  const [previewSurface, setPreviewSurface] = useState<LaptopSurface | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string>('');
  const [previewBackground, setPreviewBackground] = useState<string>('');
  const [previewDeviceType, setPreviewDeviceType] = useState<'laptop' | 'phone' | 'controller' | 'others'>('laptop');
  const [previewTitle, setPreviewTitle] = useState<string>('');
  const [laptopTextToggle, setLaptopTextToggle] = useState<Record<LaptopSurface, boolean>>({
    'top-lid': false,
    'keyboard-deck': false,
    'bottom-base': false,
  });
  const [highlightedDesignSurface, setHighlightedDesignSurface] = useState<LaptopSurface | null>(null);
  const [expandedLaptopSurface, setExpandedLaptopSurface] = useState<LaptopSurface | null>('top-lid');
  const [laptopCopiedSettings, setLaptopCopiedSettings] = useState(false);
  const [showCopyPrompt, setShowCopyPrompt] = useState(false);
  const [surfaceSyncEnabled, setSurfaceSyncEnabled] = useState<Record<LaptopSurface, boolean>>({
    'top-lid': false,
    'keyboard-deck': false,
    'bottom-base': false,
  });
  const [phoneTextToggle, setPhoneTextToggle] = useState(false);
  const [controllerTagToggle, setControllerTagToggle] = useState(false);
  const [priceNotification, setPriceNotification] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const previousPriceRef = useRef<number | null>(null);
  const surfaceAccordionRefs = useRef<Record<LaptopSurface, HTMLDivElement | null>>({
    'top-lid': null,
    'keyboard-deck': null,
    'bottom-base': null,
  });
  const surfaceDesignEditorRefs = useRef<Record<LaptopSurface, HTMLDivElement | null>>({
    'top-lid': null,
    'keyboard-deck': null,
    'bottom-base': null,
  });

  const markSelectionStarted = () => setHasStartedSelection(true);

  // Helper: Get field errors
  const getCustomerFieldErrors = () => ({
    name: clientName.trim() === '',
    phone: (() => {
      const digits = phoneNumber.replace(/\D/g, '');
      return digits.length < 10 || digits.length > 15;
    })(),
  });

  // Pricing
  const pricing = useMemo(
    () =>
      calculateClientOrderPricing({
        category,
        laptop: {
          selectedSurfaces: laptopSelectedSurfaces,
          finishes: laptopFinishes,
          customTexts: laptopTexts,
          installOption: laptopInstallOption,
        },
        phone: {
          customText: phoneCustomText,
          installOption: phoneInstallOption,
        },
        controller: {
          subtype: controllerSubtype,
          gamerTag: controllerGamerTag,
          installOption: controllerInstallOption,
        },
        others: {
          itemName,
          instructions,
        },
      }),
    [
      category,
      laptopSelectedSurfaces,
      laptopFinishes,
      laptopTexts,
      laptopInstallOption,
      phoneCustomText,
      phoneInstallOption,
      controllerSubtype,
      controllerGamerTag,
      controllerInstallOption,
      itemName,
      instructions,
    ],
  );

  const pricingQuotePending = 'quotePending' in pricing && pricing.quotePending;

  // Price change notification
  useEffect(() => {
    if (pricingQuotePending || !hasStartedSelection) {
      previousPriceRef.current = pricing.total;
      return;
    }

    if (previousPriceRef.current !== null && previousPriceRef.current !== pricing.total) {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      gain.gain.setValueAtTime(0.1, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);

      setPriceNotification(true);
      setTimeout(() => setPriceNotification(false), 600);
    }

    previousPriceRef.current = pricing.total;
  }, [pricing.total, pricingQuotePending, hasStartedSelection]);

  useEffect(() => {
    if (!onPriceChange) {
      return;
    }

    onPriceChange(pricingQuotePending ? null : pricing.total);
  }, [onPriceChange, pricingQuotePending, pricing.total]);

  useEffect(() => {
    onLineItemsChange?.(pricing.lineItems);
  }, [onLineItemsChange, pricing.lineItems]);

  useEffect(() => {
    onStepChange?.(currentStep);
  }, [currentStep, onStepChange]);

  useEffect(() => {
    if (!catalogSelection) {
      return;
    }

    const { surface, imageUrl } = catalogSelection;
    if (!imageUrl) {
      return;
    }

    if (surface === 'phone') {
      setPhoneDesignSourceMode('gallery');
      setPhoneArtworkCatalog(imageUrl);
      setPhoneArtworkFile(null);
      setPhoneDesignPreviewUrl(imageUrl);
      return;
    }

    setSurfaceDesignSourceMode((current) => ({ ...current, [surface]: 'gallery' }));
    setLaptopArtworkCatalog((current) => ({ ...current, [surface]: imageUrl }));
    setLaptopArtworkFiles((current) => ({ ...current, [surface]: null }));
    setSurfaceUploadedFile((current) => ({ ...current, [surface]: null }));
    setSurfaceDesigns((current) => ({ ...current, [surface]: { previewUrl: imageUrl } }));
  }, [catalogSelection]);

  useEffect(() => {
    onCustomerDetailsChange?.({
      name: clientName,
      phone: phoneNumber,
      category,
    });
  }, [clientName, phoneNumber, category, onCustomerDetailsChange]);

  const normalizedPhone = phoneNumber.replace(/\D/g, '');
  const hasValidPhoneNumber = normalizedPhone.length >= 10 && normalizedPhone.length <= 15;
  const hasRequiredCustomerInfo = clientName.trim() !== '' && hasValidPhoneNumber;
  const canAdvanceToStep3 =
    category !== 'others' || (itemName.trim() !== '' && instructions.trim() !== '');

  const isLaptopValid = laptopSelectedSurfaces.length > 0;
  const isPhoneValid = !!phoneModel.trim();
  const isControllerValid = !!controllerSubtype;
  const isOthersValid = itemName.trim() !== '' && instructions.trim() !== '';

  const canAdvance = () => {
    if (currentStep === 1) return true;
    if (currentStep === 2) {
      if (category === 'laptop') return isLaptopValid;
      if (category === 'phone') return isPhoneValid;
      if (category === 'controller') return isControllerValid;
      return isOthersValid;
    }
    return true;
  };

  const stepLabels = category === 'laptop'
    ? ['Details', 'Device', 'Surfaces', 'Artwork', 'Finish', 'Install', 'Review'] as const
    : category === 'phone'
    ? ['Details', 'Device', 'Artwork', 'Install', 'Review'] as const
    : category === 'controller'
    ? ['Details', 'Device', 'Design', 'Install', 'Review'] as const
    : ['Details', 'Item Details', 'Reference Photo', 'Review'] as const;

  const maxVisibleStep = stepLabels.length;

  const isStepComplete = (stepNumber: number) => {
    switch (stepNumber) {
      case 1:
        return true;
      case 2:
        if (category === 'laptop') return !!laptopModel.trim();
        if (category === 'phone') return !!phoneModel.trim();
        if (category === 'controller') return !!controllerSubtype;
        return !!(itemName.trim() && instructions.trim());
      case 3:
        if (category === 'laptop') return laptopSelectedSurfaces.length > 0;
        if (category === 'phone') {
          if (phoneDesignSourceMode === 'upload') return !!phoneArtworkFile;
          if (phoneDesignSourceMode === 'gallery') return !!phoneArtworkCatalog.trim() || !!phoneDesignPreviewUrl.trim();
          if (phoneDesignSourceMode === 'color') return !!phoneDesignPreviewUrl.trim();
          return false;
        }
        if (category === 'controller') {
          if (controllerDesignSourceMode === 'upload') return !!controllerArtworkFile;
          if (controllerDesignSourceMode === 'gallery') return !!(controllerArtworkCatalog.trim() || controllerGamerTag.trim());
          if (controllerDesignSourceMode === 'color') return !!(controllerDesignPreviewUrl.trim() || controllerGamerTag.trim());
          return !!controllerGamerTag.trim();
        }
        return !!(itemName.trim() && instructions.trim() && photoFile);
      case 4:
        if (category === 'laptop') {
          return laptopSelectedSurfaces.length > 0 && laptopSelectedSurfaces.every((surface) => {
            const mode = surfaceDesignSourceMode[surface];
            if (!mode) return false;
            if (mode === 'upload') return !!(surfaceUploadedFile[surface] || laptopArtworkFiles[surface]);
            if (mode === 'gallery') return !!(laptopArtworkCatalog[surface]?.trim());
            return !!surfaceDesigns[surface]?.previewUrl;
          });
        }
        if (category === 'phone') return !!phoneInstallOption;
        if (category === 'controller') return !!controllerInstallOption;
        return true;
      case 5:
        if (category === 'laptop') {
          return laptopSelectedSurfaces.length > 0 && laptopSelectedSurfaces.every((surface) => !!laptopFinishes[surface]);
        }
        if (category === 'phone') return true;
        return true;
      case 6:
        if (category === 'laptop') return !!laptopInstallOption;
        return true;
      case 7:
        return true;
      default:
        return false;
    }
  };

  const goToStep = (targetStep: number) => {
    if (targetStep === currentStep || targetStep > currentStep) {
      return;
    }

    if (targetStep === 1 || isStepComplete(targetStep)) {
      setStepDirection(targetStep > currentStep ? 'forward' : 'backward');
      setCurrentStep(targetStep);
      scrollToBuilderTop();
    }
  };

  const scrollToBuilderTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleContinue = () => {
    if (currentStep >= maxVisibleStep) {
      return;
    }

    if (!isStepComplete(currentStep)) {
      const firstMissingSurface =
        currentStep === 4 && category === 'laptop'
          ? laptopSelectedSurfaces.find((surface) => {
              const mode = surfaceDesignSourceMode[surface];
              if (!mode) return true;
              if (mode === 'upload') return !(surfaceUploadedFile[surface] || laptopArtworkFiles[surface]);
              if (mode === 'gallery') return !(laptopArtworkCatalog[surface]?.trim() || surfaceDesigns[surface]?.previewUrl);
              return !surfaceDesigns[surface]?.previewUrl;
            })
          : undefined;

      if (firstMissingSurface) {
        setExpandedLaptopSurface(firstMissingSurface);
        focusSurfaceDesignEditor(firstMissingSurface);
        const label = LAPTOP_SURFACES.find((item) => item.value === firstMissingSurface)?.label ?? 'surface';
        setSubmissionResult(`Please choose artwork for the ${label} before continuing.`);
        setSubmissionType('error');
        return;
      }

      setSubmissionResult('Please complete the current step before continuing.');
      setSubmissionType('error');
      return;
    }

    setSubmissionResult(null);
    setSubmissionType(null);
    setStepDirection('forward');
    setCurrentStep((step) => {
      const nextStep = Math.min(maxVisibleStep, step + 1);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
      }
      return nextStep;
    });
  };

  const handleBack = () => {
    if (currentStep <= 1) {
      return;
    }

    for (let step = currentStep - 1; step >= 1; step -= 1) {
      if (step === 1 || isStepComplete(step)) {
        setStepDirection('backward');
        setCurrentStep(step);
        scrollToBuilderTop();
        return;
      }
    }
  };

  const handleToggleLaptopSurface = (surface: LaptopSurface) => {
    markSelectionStarted();
    setLaptopSelectedSurfaces((current) =>
      current.includes(surface) ? current.filter((item) => item !== surface) : [...current, surface],
    );
  };

  const handleArtworkFileChange = (field: string, file: File | null) => {
    markSelectionStarted();
    if (category === 'phone' && field === 'phone') {
      setPhoneArtworkFile(file);
      setPhoneDesignSourceMode(file ? 'upload' : 'upload');
      if (!file) {
        setPhoneArtworkCatalog('');
        setPhoneDesignPreviewUrl('');
      }
      return;
    }

    if (category === 'controller' && field === 'controller') {
      setControllerArtworkFile(file);
      setControllerDesignSourceMode(file ? 'upload' : 'upload');
      if (!file) setControllerArtworkCatalog('');
      return;
    }

    if (field.startsWith('laptop-')) {
      const surface = field.replace('laptop-', '') as LaptopSurface;
      const previousUploadUrl = uploadPreviewUrlsRef.current[surface];
      if (previousUploadUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previousUploadUrl);
        uploadPreviewUrlsRef.current[surface] = '';
      }

      const previewUrl = file ? URL.createObjectURL(file) : '';
      if (file) {
        uploadPreviewUrlsRef.current[surface] = previewUrl;
      }

      setLaptopArtworkFiles((current) => ({ ...current, [surface]: file }));
      setLaptopArtworkCatalog((current) => ({ ...current, [surface]: '' }));
    }
  };

  const handleSelectDesignMode = (surface: LaptopSurface, mode: 'upload' | 'gallery' | 'color') => {
    markSelectionStarted();
    setSurfaceDesignSourceMode((current) => ({ ...current, [surface]: mode }));
    focusSurfaceDesignEditor(surface);
  };

  const applyUploadToSurface = (surface: LaptopSurface, file: File) => {
    markSelectionStarted();
    handleArtworkFileChange(`laptop-${surface}`, file);
    setSurfaceUploadedFile((current) => ({ ...current, [surface]: file }));
    setSurfaceDesigns((current) => ({
      ...current,
      [surface]: { previewUrl: URL.createObjectURL(file) },
    }));
  };

  const applyColorToSurface = (surface: LaptopSurface) => {
    markSelectionStarted();
    const colorValue =
      surfaceColorDesignType[surface] === 'solid'
        ? surfaceSolidColor[surface]
        : `linear-gradient(to ${surfaceGradientDirection[surface]}, ${surfaceGradientColor1[surface]}, ${surfaceGradientColor2[surface]})`;

    setSurfaceDesigns((current) => ({
      ...current,
      [surface]: { previewUrl: colorValue },
    }));
  };

  useEffect(() => {
    setSurfaceDesigns((current) => {
      let changed = false;
      const next = { ...current };

      laptopSelectedSurfaces.forEach((surface) => {
        if (surfaceDesignSourceMode[surface] !== 'color') {
          return;
        }

        const colorValue =
          surfaceColorDesignType[surface] === 'solid'
            ? surfaceSolidColor[surface]
            : `linear-gradient(to ${surfaceGradientDirection[surface]}, ${surfaceGradientColor1[surface]}, ${surfaceGradientColor2[surface]})`;

        if (current[surface]?.previewUrl !== colorValue) {
          next[surface] = { previewUrl: colorValue };
          changed = true;
        }
      });

      return changed ? next : current;
    });
  }, [
    laptopSelectedSurfaces,
    surfaceColorDesignType,
    surfaceDesignSourceMode,
    surfaceGradientColor1,
    surfaceGradientColor2,
    surfaceGradientDirection,
    surfaceSolidColor,
  ]);

  const focusSurfaceDesignEditor = (surface: LaptopSurface) => {
    setHighlightedDesignSurface(surface);
    requestAnimationFrame(() => {
      surfaceDesignEditorRefs.current[surface]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });

    window.setTimeout(() => {
      setHighlightedDesignSurface((current) => (current === surface ? null : current));
    }, 1200);
  };

  const toggleLaptopSurface = (surface: LaptopSurface) => {
    const nextExpanded = expandedLaptopSurface === surface ? null : surface;
    setExpandedLaptopSurface(nextExpanded);

    if (nextExpanded) {
      requestAnimationFrame(() => {
        surfaceAccordionRefs.current[surface]?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  };

  const handlePreviewClose = () => {
    setPreviewSurface(null);
    setPreviewImageUrl('');
    setPreviewBackground('');
    setPreviewTitle('');
    setPreviewDeviceType('laptop');
  };

  const openDesignPreview = (
    deviceType: 'laptop' | 'phone' | 'controller' | 'others',
    imageUrl: string,
    options?: { background?: string; surface?: LaptopSurface; title?: string },
  ) => {
    setPreviewDeviceType(deviceType);
    setPreviewImageUrl(imageUrl || '');
    setPreviewBackground(options?.background || '');
    setPreviewSurface(options?.surface ?? 'top-lid');
    setPreviewTitle(options?.title || '');
  };

  const handleSubmit = async () => {
    if (!hasRequiredCustomerInfo) {
      setSubmissionResult('Please fill in your name and phone number.');
      setSubmissionType('error');
      return;
    }

    setIsSubmitting(true);
    try {
      const submittedSurfaces = laptopSelectedSurfaces.map((surface) => ({
        name: surface,
        imageUrl: surfaceDesigns[surface]?.previewUrl || laptopArtworkCatalog[surface] || '',
        monogramText: laptopTexts[surface] || '',
      }));
      const orderPayload = {
        clientName,
        whatsappNumber: phoneNumber,
        category,
        device: category === 'laptop'
          ? laptopModel
          : category === 'phone'
          ? phoneModel
          : category === 'controller'
          ? controllerSubtype
          : itemName,
        deviceModel: category === 'laptop' ? laptopModel : category === 'phone' ? phoneModel : category === 'controller' ? controllerSubtype : itemName,
        coverage: category === 'laptop' ? laptopSelectedSurfaces : [],
        finish: category === 'laptop' ? laptopFinishes[laptopSelectedSurfaces[0]] || 'standard' : 'standard',
        items: pricing.lineItems,
        totalAmount: pricingQuotePending ? 0 : pricing.total,
        surfaces: submittedSurfaces,
        laptop: {
          model: laptopModel,
          selectedSurfaces: laptopSelectedSurfaces,
          customTexts: laptopSelectedSurfaces.map((surface) => ({ surface, text: laptopTexts[surface] || '' })),
        },
        laptopModel,
        laptopSelectedSurfaces,
        laptopFinishes,
        laptopTexts,
        laptopArtworkCatalog,
        laptopArtworkFiles,
        laptopInstallOption,
        phoneArtworkCatalog,
        phoneArtworkFile,
        phoneDesignSourceMode,
        phoneDesignPreviewUrl,
        phoneCustomText,
        phoneInstallOption,
        controllerSubtype,
        controllerArtworkCatalog,
        controllerArtworkFile,
        controllerDesignSourceMode,
        controllerColorDesignType,
        controllerSolidColor,
        controllerGradientColor1,
        controllerGradientColor2,
        controllerGradientDirection,
        controllerDesignPreviewUrl,
        controllerGamerTag,
        controllerInstallOption,
        itemName,
        instructions,
        photoFile,
        surfaceDesigns,
        surfaceDesignSourceMode,
        surfaceUploadedFile,
        surfaceColorDesignType,
        surfaceSolidColor,
        surfaceGradientColor1,
        surfaceGradientColor2,
        surfaceGradientDirection,
      };
      const submissionData = new FormData();
      submissionData.append('orderPayload', JSON.stringify(orderPayload));

      laptopSelectedSurfaces.forEach((surface) => {
        const file = surfaceUploadedFile[surface] || laptopArtworkFiles[surface];
        if (file) submissionData.append(`artwork_${surface}`, file, file.name);
      });
      if (phoneArtworkFile) submissionData.append('artwork_phone', phoneArtworkFile, phoneArtworkFile.name);
      if (controllerArtworkFile) submissionData.append('artwork_controller', controllerArtworkFile, controllerArtworkFile.name);
      if (photoFile) submissionData.append('photo_others', photoFile, photoFile.name);

      const result = await submitOrder(submissionData);

      if (!result.success) {
        throw new Error(result.error || 'Order submission failed');
      }

      const finalOrderId = result.orderId.startsWith('STN-')
        ? result.orderId
        : `STN-${result.orderId}`;

      onReceiptOpen({
        orderId: finalOrderId,
        clientName,
        deviceModel:
          category === 'laptop'
            ? laptopModel || 'Laptop'
            : category === 'phone'
            ? 'Phone'
            : category === 'controller'
            ? CONTROLLER_SUBTYPES.find((item) => item.value === controllerSubtype)?.label || 'Controller'
            : itemName || 'Other',
        date: new Date().toLocaleString('en-NG', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
        category,
        lineItems: pricing.lineItems,
        totalPrice: pricingQuotePending ? 0 : pricing.total,
        surfacePreviews:
          category === 'laptop'
            ? laptopSelectedSurfaces.map((surface) => ({
                label: LAPTOP_SURFACES.find((item) => item.value === surface)?.label || surface,
                previewUrl: surfaceDesigns[surface]?.previewUrl || laptopArtworkCatalog[surface] || '',
                text: laptopTexts[surface] || '',
              }))
            : [],
      });
    } catch (error) {
      console.error('Order submission failed:', error);
      setSubmissionResult('Unable to send your order right now. Please try again or contact support.');
      setSubmissionType('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const phoneArtworkLabel = phoneArtworkFile ? phoneArtworkFile.name : 'Upload your artwork';
  const controllerArtworkLabel = controllerArtworkFile ? controllerArtworkFile.name : 'Upload your artwork';

  const primarySyncSurface = laptopSelectedSurfaces[0] ?? null;
  const primarySyncSurfaceLabel = primarySyncSurface
    ? LAPTOP_SURFACES.find((item) => item.value === primarySyncSurface)?.label ?? 'Top Lid'
    : 'Top Lid';
  const hasSurfaceSyncTargets = laptopSelectedSurfaces.length > 0;
  const isPrimarySyncSurface = (surface: LaptopSurface) => surface === primarySyncSurface;
  const isSurfaceInSync = (surface: LaptopSurface) =>
    !!primarySyncSurface && surface !== primarySyncSurface && surfaceSyncEnabled[primarySyncSurface];

  const breakSyncOnSiblingChange = (surface: LaptopSurface) => {
    if (primarySyncSurface && surface !== primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
      setSurfaceSyncEnabled((current) => ({ ...current, [primarySyncSurface]: false }));
    }
  };

  const syncSourceSurfaceIfEnabled = (surface: LaptopSurface) => {
    if (primarySyncSurface && surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
      syncSelectedSurfaceToOtherSurfaces(surface);
    }
  };

  const handleBreakSync = (surface: LaptopSurface) => {
    if (surfaceSyncEnabled[surface]) {
      setSurfaceSyncEnabled((current) => ({ ...current, [surface]: false }));
    }
  };

  const syncSelectedSurfaceToOtherSurfaces = useCallback(
    (
      sourceSurface: LaptopSurface,
      overrides?: {
        text?: string;
        mode?: 'upload' | 'gallery' | 'color' | null;
        previewUrl?: string;
        artworkFile?: File | null;
        artworkCatalog?: string;
      },
    ) => {
      const sourceText = overrides?.text ?? laptopTexts[sourceSurface];
      const sourceMode = overrides?.mode ?? surfaceDesignSourceMode[sourceSurface];
      const sourcePreviewUrl =
        overrides?.previewUrl ??
        (uploadPreviewUrlsRef.current[sourceSurface] ||
          surfaceDesigns[sourceSurface]?.previewUrl ||
          laptopArtworkCatalog[sourceSurface] ||
          '');
      const sourceArtworkFile = overrides?.artworkFile ?? laptopArtworkFiles[sourceSurface];
      const sourceArtworkCatalog = overrides?.artworkCatalog ?? laptopArtworkCatalog[sourceSurface];

      laptopSelectedSurfaces.forEach((surface) => {
        if (surface === sourceSurface) {
          return;
        }

        setLaptopTexts((current) => ({ ...current, [surface]: sourceText }));
        setSurfaceDesignSourceMode((current) => ({ ...current, [surface]: sourceMode }));
        setSurfaceDesigns((current) => ({
          ...current,
          [surface]: { previewUrl: sourcePreviewUrl },
        }));
        setLaptopArtworkMode((current) => ({
          ...current,
          [surface]: sourceMode === 'upload' ? 'upload' : sourceMode === 'gallery' ? 'gallery' : 'color',
        }));
        if (sourceMode === 'upload') {
          setLaptopArtworkFiles((current) => ({ ...current, [surface]: sourceArtworkFile }));
          setLaptopArtworkCatalog((current) => ({ ...current, [surface]: '' }));
        }
        if (sourceMode === 'gallery') {
          setLaptopArtworkCatalog((current) => ({ ...current, [surface]: sourceArtworkCatalog }));
          setLaptopArtworkFiles((current) => ({ ...current, [surface]: null }));
        }
        if (sourceMode === 'color') {
          setLaptopArtworkCatalog((current) => ({ ...current, [surface]: '' }));
          setLaptopArtworkFiles((current) => ({ ...current, [surface]: null }));
          setSurfaceColorDesignType((current) => ({ ...current, [surface]: surfaceColorDesignType[sourceSurface] }));
          setSurfaceSolidColor((current) => ({ ...current, [surface]: surfaceSolidColor[sourceSurface] }));
          setSurfaceGradientColor1((current) => ({ ...current, [surface]: surfaceGradientColor1[sourceSurface] }));
          setSurfaceGradientColor2((current) => ({ ...current, [surface]: surfaceGradientColor2[sourceSurface] }));
          setSurfaceGradientDirection((current) => ({ ...current, [surface]: surfaceGradientDirection[sourceSurface] }));
        }
      });

      setLaptopCopiedSettings(true);
      setTimeout(() => setLaptopCopiedSettings(false), 2000);
    },
    [
      laptopArtworkCatalog,
      laptopArtworkFiles,
      laptopSelectedSurfaces,
      laptopTexts,
      surfaceColorDesignType,
      surfaceDesigns,
      surfaceDesignSourceMode,
      surfaceGradientColor1,
      surfaceGradientColor2,
      surfaceGradientDirection,
      surfaceSolidColor,
    ],
  );

  const toggleSurfaceSync = (surface: LaptopSurface, checked: boolean) => {
    setSurfaceSyncEnabled((current) => ({ ...current, [surface]: checked }));

    if (checked) {
      syncSelectedSurfaceToOtherSurfaces(surface);
    }
  };

  const renderPhoneArtworkContent = () => {
    const phoneOptions = [
      { value: 'gallery' as const, label: 'Gallery', description: 'STUN-FI designs', icon: 'bx-palette' },
      { value: 'upload' as const, label: 'Upload', description: 'Upload artwork', icon: 'bx-upload' },
      { value: 'color' as const, label: 'Color', description: 'Solid or gradient', icon: 'bx-droplet' },
    ];

    const phoneSelectedFormatLabel = phoneDesignSourceMode === 'upload'
      ? 'Your Own'
      : phoneDesignSourceMode === 'gallery'
      ? 'Gallery'
      : phoneDesignSourceMode === 'color'
      ? 'Color'
      : null;

    const phoneArtworkPreviewUrl =
      phoneDesignSourceMode === 'upload'
        ? phoneArtworkFile ? URL.createObjectURL(phoneArtworkFile) : ''
        : phoneDesignSourceMode === 'gallery'
        ? phoneArtworkCatalog || phoneDesignPreviewUrl
        : phoneDesignSourceMode === 'color'
        ? phoneDesignPreviewUrl
        : '';

    const phonePreviewBackground = phoneDesignSourceMode === 'color' ? phoneDesignPreviewUrl || '#ffffff' : '';

    return (
      <div className="builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-black/70">Choose artwork for your phone</p>
        </div>

        {submissionResult && submissionType === 'error' ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {submissionResult}
          </div>
        ) : null}

        <div className="space-y-4 rounded-3xl border border-black/10 bg-[#f7f7f5] p-4 sm:p-5">
          <div className="hidden sm:block">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-black/70">Choose one design format</p>
            <p className="mt-1 text-xs text-black/55">Select one option below. You do not need to use all three.</p>

            <div className="mt-3 rounded-2xl border border-black/10 bg-white p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/60">Selected format</p>
                  <p className="mt-1 text-sm font-bold text-black">{phoneSelectedFormatLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhoneDesignSourceMode(null)}
                  className="rounded-full border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-xs font-semibold text-black transition hover:border-black/30"
                >
                  Change design format
                </button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {phoneOptions.map((option) => {
                const isActive = phoneDesignSourceMode === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setPhoneDesignSourceMode(option.value)}
                    className={`group relative flex min-w-0 flex-1 items-center justify-center rounded-xl border px-2 py-2 text-center transition-all duration-200 sm:block sm:overflow-hidden sm:rounded-2xl sm:border-2 sm:bg-white sm:p-0 sm:text-left ${
                      isActive
                        ? 'border-[#66cccc] bg-[#f4fbfb] shadow-[0_0_0_1px_rgba(102,204,204,0.25)] sm:shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                        : 'border-black/15 bg-white hover:border-black/30'
                    }`}
                  >
                    <div className="relative hidden h-32 items-center justify-center overflow-hidden rounded-t-xl bg-gradient-to-br from-[#f0f1ee] to-[#e8e8e5] sm:flex">
                      <div className="text-center">
                        <div className="mb-1 text-3xl text-black/20">
                          <i className={`bx ${option.icon}`} />
                        </div>
                        <p className="text-xs text-black/40">{option.label}</p>
                      </div>
                    </div>
                    <div className="sm:space-y-2 sm:p-3">
                      <span className="text-xs font-bold text-black sm:text-sm">{option.label}</span>
                      <p className="hidden text-xs text-black/60 sm:block">{option.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-1 rounded-2xl bg-[#efefef] p-1 sm:hidden" role="radiogroup" aria-label="Phone artwork source">
            {phoneOptions.map((option) => {
              const isActive = phoneDesignSourceMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setPhoneDesignSourceMode(option.value)}
                  className={`min-w-0 flex-1 rounded-xl px-2 py-2 text-xs font-bold transition ${isActive ? 'bg-black text-white shadow-sm' : 'text-black/65 hover:text-black'}`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {phoneDesignSourceMode === 'upload' && (
            <div className="space-y-3">
              <label className="space-y-2">
                <span className="text-sm font-semibold text-black">Your Artwork</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => handleArtworkFileChange('phone', event.target.files?.[0] ?? null)}
                  className="hidden"
                  id="phone-artwork"
                />
                <label htmlFor="phone-artwork" className="inline-flex w-full cursor-pointer items-center justify-between rounded-2xl border border-dashed border-black/20 bg-white px-4 py-3 text-sm font-medium text-black transition hover:border-black/40">
                  <span>{phoneArtworkLabel}</span>
                  <span className="text-black/60">Browse</span>
                </label>
              </label>

              {phoneArtworkPreviewUrl ? (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#f7f7f5]">
                    <img
                      src={phoneArtworkPreviewUrl}
                      alt="Phone uploaded artwork preview"
                      className="h-40 w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openDesignPreview('phone', phoneArtworkPreviewUrl, { background: phonePreviewBackground, title: 'Phone design preview' })}
                    className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
                  >
                    <i className="bx bx-show-alt" /> Preview selected design
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {phoneDesignSourceMode === 'gallery' && (
            <div className="rounded-2xl border border-black/10 bg-white p-4 space-y-3">
              {phoneArtworkCatalog || phoneDesignPreviewUrl ? (
                <>
                  <div className="overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                    <img
                      src={phoneArtworkCatalog || phoneDesignPreviewUrl}
                      alt="Phone selected gallery artwork"
                      className="h-40 w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/60">Selected artwork</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openDesignPreview('phone', phoneArtworkCatalog || phoneDesignPreviewUrl, { background: phonePreviewBackground, title: 'Phone design preview' })}
                        className="rounded-full border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-xs font-semibold text-black transition hover:border-black/30"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => onCatalogOpen('phone')}
                        className="rounded-full border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-xs font-semibold text-black transition hover:border-black/30"
                      >
                        Change design
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onCatalogOpen('phone')}
                  className="w-full min-h-10 rounded-xl border border-black/10 bg-white px-3 py-2 text-sm font-medium text-black transition hover:border-black/40"
                >
                  <i className="bx bx-palette mr-2" /> Browse Gallery
                </button>
              )}
            </div>
          )}

          {phoneDesignSourceMode === 'color' && (
            <div className="rounded-2xl border border-black/10 bg-white p-4 space-y-3">
              <div className="overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                <div
                  className="h-40 w-full"
                  style={{ background: phoneDesignPreviewUrl || '#ffffff' }}
                  aria-label="Phone color design preview"
                />
              </div>

              <button
                type="button"
                onClick={() => openDesignPreview('phone', '', { background: phoneDesignPreviewUrl || '#ffffff', title: 'Phone design preview' })}
                className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
              >
                <i className="bx bx-show-alt" /> Preview selected design
              </button>

              <div className="flex gap-1 rounded-xl bg-[#efefef] p-1 w-auto">
                <button
                  type="button"
                  onClick={() => setPhoneColorDesignType('solid')}
                  className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${phoneColorDesignType === 'solid' ? 'bg-black text-white' : 'text-black/70'}`}
                >
                  Solid
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneColorDesignType('gradient')}
                  className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${phoneColorDesignType === 'gradient' ? 'bg-black text-white' : 'text-black/70'}`}
                >
                  Gradient
                </button>
              </div>

              {phoneColorDesignType === 'solid' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={phoneSolidColor}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPhoneSolidColor(next);
                        setPhoneDesignPreviewUrl(next);
                      }}
                      className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={phoneSolidColor}
                      onChange={(e) => {
                        const next = e.target.value;
                        setPhoneSolidColor(next);
                        setPhoneDesignPreviewUrl(next);
                      }}
                      className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                    />
                  </div>
                  <div className="h-16 rounded-lg border border-black/10" style={{ backgroundColor: phoneSolidColor }} />
                </div>
              )}

              {phoneColorDesignType === 'gradient' && (
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <span className="text-xs text-black/60 font-semibold">Color 1</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={phoneGradientColor1}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPhoneGradientColor1(next);
                          setPhoneDesignPreviewUrl(`linear-gradient(to ${phoneGradientDirection}, ${next}, ${phoneGradientColor2})`);
                        }}
                        className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={phoneGradientColor1}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPhoneGradientColor1(next);
                          setPhoneDesignPreviewUrl(`linear-gradient(to ${phoneGradientDirection}, ${next}, ${phoneGradientColor2})`);
                        }}
                        className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs text-black/60 font-semibold">Color 2</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={phoneGradientColor2}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPhoneGradientColor2(next);
                          setPhoneDesignPreviewUrl(`linear-gradient(to ${phoneGradientDirection}, ${phoneGradientColor1}, ${next})`);
                        }}
                        className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={phoneGradientColor2}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPhoneGradientColor2(next);
                          setPhoneDesignPreviewUrl(`linear-gradient(to ${phoneGradientDirection}, ${phoneGradientColor1}, ${next})`);
                        }}
                        className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs text-black/60 font-semibold">Direction</span>
                    <div className="grid grid-cols-5 gap-1">
                      {(['left', 'top-left', 'top', 'top-right', 'right'] as const).map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => {
                            setPhoneGradientDirection(dir);
                            setPhoneDesignPreviewUrl(`linear-gradient(to ${dir}, ${phoneGradientColor1}, ${phoneGradientColor2})`);
                          }}
                          className={`h-8 rounded-lg text-xs font-bold transition ${phoneGradientDirection === dir ? 'bg-black text-white' : 'border border-black/10 bg-white text-black'}`}
                        >
                          {dir === 'left' && '←'}
                          {dir === 'top-left' && '↖'}
                          {dir === 'top' && '↑'}
                          {dir === 'top-right' && '↗'}
                          {dir === 'right' && '→'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className="h-16 rounded-lg border border-black/10 transition-all"
                    style={{
                      background: `linear-gradient(to ${phoneGradientDirection}, ${phoneGradientColor1}, ${phoneGradientColor2})`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {!phoneTextToggle ? (
              <button
                type="button"
                onClick={() => setPhoneTextToggle(true)}
                className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm text-black/70 transition hover:border-black"
              >
                <i className="bx bx-plus mr-2" />Add text
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-black">Custom Text</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneTextToggle(false);
                      setPhoneCustomText('');
                    }}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    <i className="bx bx-x" />Remove
                  </button>
                </div>
                <input
                  type="text"
                  value={phoneCustomText}
                  onChange={(event) => {
                    markSelectionStarted();
                    setPhoneCustomText(event.target.value);
                  }}
                  placeholder="Enter custom text"
                  className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                  autoFocus
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Placeholder laptop artwork content (simplified for Step 4)
  const renderLaptopArtworkContent = () => (
    <div className="builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-black/70">Choose artwork for each surface</p>
      </div>

      {submissionResult && submissionType === 'error' ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {submissionResult}
        </div>
      ) : null}

      {laptopSelectedSurfaces.length === 0 ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          Select surfaces in the previous step to continue.
        </div>
      ) : (
        <div className="space-y-3">
          {laptopSelectedSurfaces.map((surface) => {
            const isExpanded = expandedLaptopSurface === surface;
            const surfaceLabel = LAPTOP_SURFACES.find((item) => item.value === surface)?.label;

            return (
              <div
                key={surface}
                ref={(node) => { surfaceAccordionRefs.current[surface] = node; }}
                className={`overflow-hidden rounded-3xl border transition-all duration-300 ${
                  isExpanded
                    ? 'border-[#2f8f8f] bg-[#edf8f8] shadow-[0_8px_24px_rgba(47,143,143,0.14)]'
                    : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleLaptopSurface(surface)}
                  aria-expanded={isExpanded}
                  className={`w-full p-5 transition text-left ${
                    isExpanded
                      ? 'border-b border-[#2f8f8f]/30 bg-[#dff3f3]'
                      : 'rounded-3xl border border-black/10 bg-white hover:border-black/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-lg font-semibold text-black">
                      {surfaceLabel}
                      {isExpanded ? <span className="rounded-full bg-[#2f8f8f] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white">Editing</span> : null}
                    </span>
                    <i className={`bx bx-chevron-down transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {isExpanded && (
                  <div className="space-y-4 bg-[#f7f7f5] p-4 sm:p-5">
                    {!isPrimarySyncSurface(surface) && isSurfaceInSync(surface) && (
                      <div className="rounded-xl border border-[#9adada] bg-[#edf9f9] px-3 py-2 text-xs font-semibold text-[#2f7777]">
                        In sync with {primarySyncSurfaceLabel}
                      </div>
                    )}

                    <div
                      ref={(node) => { surfaceDesignEditorRefs.current[surface] = node; }}
                      className={`space-y-4 rounded-2xl border p-3 transition-all duration-300 ${
                        highlightedDesignSurface === surface ? 'border-[#2f7777] bg-[#edf5f5] ring-2 ring-[#2f7777]/35' : 'border-transparent bg-transparent'
                      }`}
                    >
                      <div>
                        <p className="mb-3 text-xs font-semibold text-[#2f7777]">Artwork settings for {surfaceLabel}</p>
                        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-black/70">Choose one design format</p>
                        <p className="mt-1 text-xs text-black/55">Select one option below. You do not need to use all three.</p>
                        <div className="mt-3 flex gap-1 rounded-2xl bg-[#efefef] p-1 sm:hidden" role="radiogroup" aria-label={`${surfaceLabel ?? 'Surface'} design format`}>
                          {[
                            { value: 'gallery' as const, label: 'Gallery' },
                            { value: 'upload' as const, label: 'Upload' },
                            { value: 'color' as const, label: 'Color' },
                          ].map((option) => {
                            const isActive = (surfaceDesignSourceMode[surface] || 'gallery') === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => handleSelectDesignMode(surface, option.value)}
                                className={`min-w-0 flex-1 rounded-xl px-2 py-2 text-xs font-bold transition ${isActive ? 'bg-black text-white shadow-sm' : 'text-black/65 hover:text-black'}`}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                        {surfaceDesignSourceMode[surface] ? (
                          <div className="hidden rounded-2xl border border-black/10 bg-white p-3 sm:block">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/60">Selected format</p>
                                <p className="mt-1 text-sm font-bold text-black">
                                  {surfaceDesignSourceMode[surface] === 'upload' && 'Your Own'}
                                  {surfaceDesignSourceMode[surface] === 'gallery' && 'Gallery'}
                                  {surfaceDesignSourceMode[surface] === 'color' && 'Color'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSurfaceDesignSourceMode((current) => ({ ...current, [surface]: null }))}
                                className="rounded-full border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-xs font-semibold text-black transition hover:border-black/30"
                              >
                                Change design format
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 hidden gap-1 rounded-2xl bg-[#efefef] p-1 sm:grid sm:grid-cols-3 sm:gap-3 sm:rounded-none sm:bg-transparent sm:p-0" role="radiogroup" aria-label={`${surfaceLabel ?? 'Surface'} design format`}>
                            <button
                              type="button"
                              aria-pressed="false"
                              onClick={() => handleSelectDesignMode(surface, 'gallery')}
                              className="group relative flex min-w-0 flex-1 items-center justify-center rounded-xl border border-transparent px-2 py-2 text-center transition-all duration-200 hover:border-black/30 sm:block sm:overflow-hidden sm:rounded-2xl sm:border-2 sm:bg-white sm:p-0 sm:text-left"
                            >
                              <div className="relative hidden h-32 items-center justify-center overflow-hidden rounded-t-xl bg-gradient-to-br from-[#f0f1ee] to-[#e8e8e5] sm:flex">
                                <div className="text-center">
                                  <div className="text-3xl text-black/20 mb-1">
                                    <i className="bx bx-palette" />
                                  </div>
                                  <p className="text-xs text-black/40">Gallery</p>
                                </div>
                              </div>
                              <div className="sm:space-y-2 sm:p-3">
                                <span className="text-xs font-bold text-black sm:text-sm">Gallery</span>
                                <p className="hidden text-xs text-black/60 sm:block">STUN-FI designs</p>
                              </div>
                            </button>

                            <button
                              type="button"
                              aria-pressed="false"
                              onClick={() => handleSelectDesignMode(surface, 'upload')}
                              className="group relative flex min-w-0 flex-1 items-center justify-center rounded-xl border border-transparent px-2 py-2 text-center transition-all duration-200 hover:border-black/30 sm:block sm:overflow-hidden sm:rounded-2xl sm:border-2 sm:bg-white sm:p-0 sm:text-left"
                            >
                              <div className="relative hidden h-32 items-center justify-center overflow-hidden rounded-t-xl bg-gradient-to-br from-[#f0f1ee] to-[#e8e8e5] sm:flex">
                                <div className="text-center">
                                  <div className="text-3xl text-black/20 mb-1">
                                    <i className="bx bx-upload" />
                                  </div>
                                  <p className="text-xs text-black/40">Upload</p>
                                </div>
                              </div>
                              <div className="sm:space-y-2 sm:p-3">
                                <span className="text-xs font-bold text-black sm:text-sm">Upload</span>
                                <p className="hidden text-xs text-black/60 sm:block">Upload artwork</p>
                              </div>
                            </button>

                            <button
                              type="button"
                              aria-pressed="false"
                              onClick={() => handleSelectDesignMode(surface, 'color')}
                              className="group relative flex min-w-0 flex-1 items-center justify-center rounded-xl border border-transparent px-2 py-2 text-center transition-all duration-200 hover:border-black/30 sm:block sm:overflow-hidden sm:rounded-2xl sm:border-2 sm:bg-white sm:p-0 sm:text-left"
                            >
                              <div className="relative hidden h-32 items-center justify-center overflow-hidden rounded-t-xl bg-gradient-to-br from-[#f0f1ee] to-[#e8e8e5] sm:flex">
                                <div className="text-center">
                                  <div className="text-3xl text-black/20 mb-1">
                                    <i className="bx bx-droplet" />
                                  </div>
                                  <p className="text-xs text-black/40">Color</p>
                                </div>
                              </div>
                              <div className="sm:space-y-2 sm:p-3">
                                <span className="text-xs font-bold text-black sm:text-sm">Color</span>
                                <p className="hidden text-xs text-black/60 sm:block">Solid or gradient</p>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>

                      {surfaceDesignSourceMode[surface] === 'upload' && (
                        <div className="rounded-2xl border border-black/10 bg-white p-4 space-y-3">
                          <span className="text-sm text-black/70">Your artwork file</span>
                          {(surfaceUploadedFile[surface] || laptopArtworkFiles[surface]) && surfaceDesigns[surface]?.previewUrl && (
                            <>
                              <div className="overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                                <img
                                  src={surfaceDesigns[surface].previewUrl}
                                  alt={`${surfaceLabel ?? 'Surface'} uploaded artwork`}
                                  className="h-28 w-full object-cover"
                                />
                              </div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/60">Uploaded artwork</p>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) {
                                if (surface !== primarySyncSurface) {
                                  breakSyncOnSiblingChange(surface);
                                }
                                applyUploadToSurface(surface, file);
                                if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                  syncSourceSurfaceIfEnabled(surface);
                                }
                              }
                            }}
                            className="hidden"
                            id={`phase3-surface-upload-${surface}`}
                          />
                          <label htmlFor={`phase3-surface-upload-${surface}`} className="inline-flex w-full cursor-pointer items-center justify-between rounded-xl border border-dashed border-black/20 bg-white px-3 py-2 text-sm font-medium text-black transition hover:border-black/40">
                            <span>{surfaceUploadedFile[surface]?.name || 'Choose file'}</span>
                            <span className="text-black/60">Browse</span>
                          </label>
                        </div>
                      )}

                      {(surfaceDesignSourceMode[surface] === 'gallery' || !surfaceDesignSourceMode[surface]) && (
                        <div className={`rounded-2xl border border-black/10 bg-white p-4 space-y-3 ${!surfaceDesignSourceMode[surface] ? 'sm:hidden' : ''}`}>
                          {laptopArtworkCatalog[surface] ? (
                            <>
                              <div className="overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                                <img
                                  src={laptopArtworkCatalog[surface]}
                                  alt={`${surfaceLabel ?? 'Surface'} selected gallery artwork`}
                                  className="h-28 w-full object-cover"
                                />
                              </div>
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/60">Selected artwork</span>
                                <button
                                  type="button"
                                  onClick={() => onCatalogOpen(surface)}
                                  className="rounded-full border border-black/10 bg-[#f7f7f5] px-3 py-1.5 text-xs font-semibold text-black transition hover:border-black/30"
                                >
                                  Change design
                                </button>
                              </div>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onCatalogOpen(surface)}
                              className="w-full min-h-10 rounded-xl border border-black/10 bg-white px-3 py-2 text-sm font-medium text-black transition hover:border-black/40"
                            >
                              <i className="bx bx-palette mr-2" /> Browse Gallery
                            </button>
                          )}
                        </div>
                      )}

                      {surfaceDesignSourceMode[surface] === 'color' && (
                        <div className="rounded-2xl border border-black/10 bg-white p-4 space-y-3">
                          <div className="flex gap-1 rounded-xl bg-[#efefef] p-1 w-auto">
                            <button
                              type="button"
                              onClick={() => {
                                if (surface !== primarySyncSurface) {
                                  breakSyncOnSiblingChange(surface);
                                }
                                setSurfaceColorDesignType((m) => ({ ...m, [surface]: 'solid' }));
                                if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                  const nextPreview = `#${surfaceSolidColor[surface]}`;
                                  syncSelectedSurfaceToOtherSurfaces(surface, {
                                    mode: 'color',
                                    previewUrl: nextPreview,
                                  });
                                }
                              }}
                              className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${surfaceColorDesignType[surface] === 'solid' ? 'bg-black text-white' : 'text-black/70'}`}
                            >
                              Solid
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (surface !== primarySyncSurface) {
                                  breakSyncOnSiblingChange(surface);
                                }
                                setSurfaceColorDesignType((m) => ({ ...m, [surface]: 'gradient' }));
                                if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                  const nextPreview = `linear-gradient(to ${surfaceGradientDirection[surface]}, ${surfaceGradientColor1[surface]}, ${surfaceGradientColor2[surface]})`;
                                  syncSelectedSurfaceToOtherSurfaces(surface, {
                                    mode: 'color',
                                    previewUrl: nextPreview,
                                  });
                                }
                              }}
                              className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${surfaceColorDesignType[surface] === 'gradient' ? 'bg-black text-white' : 'text-black/70'}`}
                            >
                              Gradient
                            </button>
                          </div>

                          {surfaceColorDesignType[surface] === 'solid' && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={surfaceSolidColor[surface]}
                                  onChange={(e) => {
                                    if (surface !== primarySyncSurface) {
                                      breakSyncOnSiblingChange(surface);
                                    }
                                    setSurfaceSolidColor((m) => ({ ...m, [surface]: e.target.value }));
                                    if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                      syncSourceSurfaceIfEnabled(surface);
                                    }
                                  }}
                                  className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                                />
                                <input
                                  type="text"
                                  value={surfaceSolidColor[surface]}
                                  onChange={(e) => {
                                    if (surface !== primarySyncSurface) {
                                      breakSyncOnSiblingChange(surface);
                                    }
                                    setSurfaceSolidColor((m) => ({ ...m, [surface]: e.target.value }));
                                    if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                      syncSourceSurfaceIfEnabled(surface);
                                    }
                                  }}
                                  className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                                />
                              </div>
                              <div className="h-16 rounded-lg border border-black/10" style={{ backgroundColor: surfaceSolidColor[surface] }} />
                            </div>
                          )}

                          {surfaceColorDesignType[surface] === 'gradient' && (
                            <div className="space-y-2">
                              <div className="space-y-1.5">
                                <span className="text-xs text-black/60 font-semibold">Color 1</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={surfaceGradientColor1[surface]}
                                    onChange={(e) => {
                                      if (surface !== primarySyncSurface) {
                                        breakSyncOnSiblingChange(surface);
                                      }
                                      setSurfaceGradientColor1((m) => ({ ...m, [surface]: e.target.value }));
                                      if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                        syncSourceSurfaceIfEnabled(surface);
                                      }
                                    }}
                                    className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                                  />
                                  <input
                                    type="text"
                                    value={surfaceGradientColor1[surface]}
                                    onChange={(e) => {
                                      if (surface !== primarySyncSurface) {
                                        breakSyncOnSiblingChange(surface);
                                      }
                                      setSurfaceGradientColor1((m) => ({ ...m, [surface]: e.target.value }));
                                      if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                        syncSourceSurfaceIfEnabled(surface);
                                      }
                                    }}
                                    className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <span className="text-xs text-black/60 font-semibold">Color 2</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={surfaceGradientColor2[surface]}
                                    onChange={(e) => {
                                      if (surface !== primarySyncSurface) {
                                        breakSyncOnSiblingChange(surface);
                                      }
                                      setSurfaceGradientColor2((m) => ({ ...m, [surface]: e.target.value }));
                                      if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                        syncSourceSurfaceIfEnabled(surface);
                                      }
                                    }}
                                    className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                                  />
                                  <input
                                    type="text"
                                    value={surfaceGradientColor2[surface]}
                                    onChange={(e) => {
                                      if (surface !== primarySyncSurface) {
                                        breakSyncOnSiblingChange(surface);
                                      }
                                      setSurfaceGradientColor2((m) => ({ ...m, [surface]: e.target.value }));
                                      if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                        syncSourceSurfaceIfEnabled(surface);
                                      }
                                    }}
                                    className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <span className="text-xs text-black/60 font-semibold">Direction</span>
                                <div className="grid grid-cols-5 gap-1">
                                  {(['left', 'top-left', 'top', 'top-right', 'right'] as const).map((dir) => (
                                    <button
                                      key={dir}
                                      type="button"
                                      onClick={() => {
                                        if (surface !== primarySyncSurface) {
                                          breakSyncOnSiblingChange(surface);
                                        }
                                        setSurfaceGradientDirection((m) => ({ ...m, [surface]: dir }));
                                        if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                          syncSourceSurfaceIfEnabled(surface);
                                        }
                                      }}
                                      className={`h-8 rounded-lg text-xs font-bold transition ${surfaceGradientDirection[surface] === dir ? 'bg-black text-white' : 'border border-black/10 bg-white text-black'}`}
                                    >
                                      {dir === 'left' && '←'}
                                      {dir === 'top-left' && '↖'}
                                      {dir === 'top' && '↑'}
                                      {dir === 'top-right' && '↗'}
                                      {dir === 'right' && '→'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div
                                className="h-16 rounded-lg border border-black/10 transition-all"
                                style={{
                                  background: `linear-gradient(to ${surfaceGradientDirection[surface]}, ${surfaceGradientColor1[surface]}, ${surfaceGradientColor2[surface]})`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {(surfaceDesignSourceMode[surface] === 'gallery' || surfaceDesignSourceMode[surface] === 'upload' || surfaceDesignSourceMode[surface] === 'color') && (
                        <button
                          type="button"
                          onClick={() => {
                            const activeSurfaceLabel = LAPTOP_SURFACES.find((item) => item.value === surface)?.label || 'Laptop surface';
                            const selectedPreviewUrl = surfaceDesignSourceMode[surface] === 'gallery'
                              ? (laptopArtworkCatalog[surface] || '')
                              : surfaceDesignSourceMode[surface] === 'upload'
                              ? (surfaceDesigns[surface]?.previewUrl || '')
                              : '';
                            const selectedBackground = surfaceDesignSourceMode[surface] === 'color'
                              ? (surfaceColorDesignType[surface] === 'gradient'
                                ? `linear-gradient(to ${surfaceGradientDirection[surface]}, ${surfaceGradientColor1[surface]}, ${surfaceGradientColor2[surface]})`
                                : surfaceSolidColor[surface])
                              : '';

                            if (surfaceDesignSourceMode[surface] === 'color') {
                              openDesignPreview('laptop', '', {
                                surface,
                                background: selectedBackground,
                                title: `${activeSurfaceLabel} surface preview`,
                              });
                              return;
                            }

                            if (selectedPreviewUrl) {
                              openDesignPreview('laptop', selectedPreviewUrl, {
                                surface,
                                title: `${activeSurfaceLabel} surface preview`,
                              });
                            }
                          }}
                          className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
                        >
                          <i className="bx bx-show-alt" /> Preview selected design
                        </button>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        {!laptopTextToggle[surface] ? (
                          <button
                            type="button"
                            onClick={() => {
                              setLaptopTextToggle((current) => ({ ...current, [surface]: true }));
                              if (surface !== primarySyncSurface) {
                                breakSyncOnSiblingChange(surface);
                              }
                            }}
                            className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm text-black/70 transition hover:border-black"
                          >
                            <i className="bx bx-plus mr-2" />Add text (optional)
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-black/70">Custom text</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setLaptopTextToggle((current) => ({ ...current, [surface]: false }));
                                  setLaptopTexts((current) => ({ ...current, [surface]: '' }));
                                  breakSyncOnSiblingChange(surface);
                                }}
                                className="text-sm text-red-600 hover:text-red-700"
                              >
                                <i className="bx bx-x" />Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              value={laptopTexts[surface]}
                              onChange={(event) => {
                                markSelectionStarted();
                                const nextText = event.target.value;
                                if (surface !== primarySyncSurface) {
                                  breakSyncOnSiblingChange(surface);
                                }
                                setLaptopTexts((current) => ({ ...current, [surface]: nextText }));
                                if (surface === primarySyncSurface && surfaceSyncEnabled[primarySyncSurface]) {
                                  syncSelectedSurfaceToOtherSurfaces(surface, {
                                    text: nextText,
                                  });
                                }
                              }}
                              placeholder="Enter text for this surface"
                              className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                              autoFocus
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {isPrimarySyncSurface(surface) && hasSurfaceSyncTargets && (
                      <div className="animate-pulse rounded-2xl border-2 border-[#66cccc] bg-[#edf9f9] p-3 shadow-[0_0_0_3px_rgba(102,204,204,0.2),0_0_22px_rgba(102,204,204,0.75)]">
                        <label className="flex cursor-pointer items-start justify-between gap-3">
                          <div className="space-y-1">
                            <span className="block text-sm font-black text-black">Apply this design to all selected surfaces</span>
                            <span className="block text-xs leading-relaxed text-black/65">
                              When enabled, every other selected surface stays in sync with {primarySyncSurfaceLabel}.
                            </span>
                          </div>
                          <input
                            type="checkbox"
                            checked={surfaceSyncEnabled[surface]}
                            onChange={(event) => {
                              const enabled = event.target.checked;
                              toggleSurfaceSync(surface, enabled);
                              if (!enabled) handleBreakSync(surface);
                            }}
                            className="mt-1 h-4 w-4 accent-[#2f7777]"
                          />
                        </label>
                      </div>
                    )}

                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  // MAIN RENDER
  return (
    <section id="builder" className="builder-shell mb-10 overflow-hidden rounded-[2.5rem] border border-black/10 bg-white/90 p-4 shadow-glow backdrop-blur sm:p-6">
      <div className="builder-content space-y-8">
        {/* Stepper */}
        <div
          className="builder-progress"
          style={{
            ['--step-progress' as string]: `${(currentStep / stepLabels.length) * 100}%`,
          }}
          aria-label="Customization steps"
        >
          <div className="builder-progress-mobile-status">
            <span>Step {String(currentStep).padStart(2, '0')} of 07</span>
            <strong>{stepLabels[currentStep - 1]}</strong>
          </div>
          {stepLabels.map((step, index) => {
            const stepNumber = index + 1;
            const isComplete = isStepComplete(stepNumber);
            const isCurrent = currentStep === stepNumber;
            const isLocked = stepNumber > currentStep;
            const isClickable = !isCurrent && !isLocked && isComplete;

            return (
              <button
                key={step}
                type="button"
                onClick={() => goToStep(stepNumber)}
                disabled={isLocked || isCurrent || !isClickable}
                aria-current={isCurrent ? 'step' : undefined}
                aria-disabled={isLocked || !isClickable}
                className={`builder-progress-step ${isCurrent ? 'is-active' : ''} ${isComplete ? 'is-complete' : ''} ${isLocked ? 'is-locked' : ''}`}
              >
                <span>{String(stepNumber).padStart(2, '0')}</span>
                <strong>{step}</strong>
              </button>
            );
          })}
        </div>

        {/* STEP 1: Details */}
        {currentStep === 1 && (
          <div className={`builder-panel rounded-3xl border border-black/10 bg-[#f7f7f5] p-5 sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div className="mb-6">
              <h3 className="text-lg font-bold text-black">Your Details</h3>
              <p className="text-sm text-black/60 mt-1">Start by telling us about yourself</p>
            </div>

            <div className="space-y-2">
              <span className="text-sm font-semibold text-black">Order Category</span>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Order category">
                {CATEGORY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={category === option.value}
                    onClick={() => {
                      markSelectionStarted();
                      setCategory(option.value);
                    }}
                    className={`rounded-2xl border-2 px-3 py-4 text-center transition-all duration-200 ${
                      category === option.value
                        ? 'border-[#66cccc] bg-[#f4fbfb] text-black shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                        : 'border-black/10 bg-white text-black/70 hover:border-black/35 hover:text-black'
                    }`}
                  >
                    <i className={`bx ${option.icon} text-3xl`} aria-hidden="true" />
                    <span className="mt-2 block text-sm font-bold">{option.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {submissionResult && submissionType === 'error' ? (
              <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {submissionResult}
              </div>
            ) : null}
          </div>
        )}

        {/* STEP 2: Device */}
        {currentStep === 2 && category !== 'phone' && (
          <div className={`builder-panel rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div className="mb-6">
              <h3 className="text-lg font-bold text-black">
                {category === 'laptop' && 'Your Laptop'}
                {category === 'controller' && 'Your Controller'}
                {category === 'others' && 'Your Item'}
              </h3>
              <p className="text-sm text-black/60 mt-1">
                {category === 'laptop' && 'Enter your laptop model'}
                {category === 'controller' && 'Pick your controller type'}
                {category === 'others' && 'Tell us about your item'}
              </p>
            </div>

            {category === 'laptop' && (
              <label className="space-y-2">
                <span className="text-sm font-semibold text-black">Laptop Model</span>
                <input
                  type="text"
                  value={laptopModel}
                  onChange={(event) => {
                    markSelectionStarted();
                    setLaptopModel(event.target.value);
                  }}
                  placeholder="e.g. MacBook Pro 16"
                  className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                />
              </label>
            )}

            {category === 'controller' && (
              <div className="space-y-3">
                <span className="text-sm font-semibold text-black">Controller Type</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  {CONTROLLER_SUBTYPES.map((subtype) => {
                    const isSelected = controllerSubtype === subtype.value;

                    return (
                      <button
                        key={subtype.value}
                        type="button"
                        onClick={() => {
                          markSelectionStarted();
                          setControllerSubtype(subtype.value as ControllerSubtype);
                        }}
                        className={`relative rounded-3xl border-2 px-5 py-4 text-left font-bold transition-all duration-200 ${
                          isSelected
                            ? 'border-[#66cccc] bg-[#f4fbfb] shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                            : 'border-black/20 bg-white text-black hover:border-black hover:shadow-md'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-black/10 bg-[#f7f7f5] text-xl text-black/80">
                              <i className="bx bx-joystick" aria-hidden="true" />
                            </div>
                            <div>
                              <div className="text-base font-black">{subtype.label}</div>
                              <div className={`text-xs mt-1 ${isSelected ? 'text-black/70' : 'text-black/60'}`}>
                                {subtype.value === 'ps3' ? 'Classic controller' : 'Modern controller'}
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2f7777] bg-[#66cccc] text-white shadow-sm">
                              <i className="bx bx-check text-lg" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {category === 'others' && (
              <div className="space-y-4">
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-black">Item Name</span>
                  <input
                    type="text"
                    value={itemName}
                    onChange={(event) => {
                      markSelectionStarted();
                      setItemName(event.target.value);
                    }}
                    placeholder="e.g. Anker Power Bank"
                    className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-black">Coverage Details</span>
                  <textarea
                    value={instructions}
                    onChange={(event) => {
                      markSelectionStarted();
                      setInstructions(event.target.value);
                    }}
                    rows={4}
                    placeholder="Describe the coverage and any reference measurements"
                    className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Surfaces (Laptop only) */}
        {currentStep === 3 && category === 'laptop' && (
          <div className={`builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div>
              <h3 className="text-lg font-bold text-black">Which surfaces?</h3>
              <p className="text-sm text-black/60 mt-1">All three surfaces are selected by default. Tap any surface you do not want to cover to unselect it.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {LAPTOP_SURFACES.map((surface) => {
                const selected = laptopSelectedSurfaces.includes(surface.value);
                const imagePath =
                  surface.value === 'top-lid'
                    ? '/img/Top.png'
                    : surface.value === 'keyboard-deck'
                    ? '/img/Keyboard.png'
                    : '/img/Bottom.png';

                const description =
                  surface.value === 'top-lid'
                    ? 'Outer back cover'
                    : surface.value === 'keyboard-deck'
                    ? 'Palm rest & trackpad'
                    : 'Underside of laptop';

                return (
                  <button
                    key={surface.value}
                    type="button"
                    onClick={() => handleToggleLaptopSurface(surface.value)}
                    className={`group relative overflow-hidden rounded-[1.75rem] border-2 bg-white p-0 text-left transition-all duration-200 ${
                      selected
                        ? 'border-[#66cccc] bg-[#f4fbfb] shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                        : 'border-black/10 hover:border-black/30 hover:bg-[#fafaf9]'
                    }`}
                    aria-pressed={selected}
                  >
                    <div className="relative overflow-hidden rounded-t-[1.5rem] bg-[#f0f1ee]">
                      <div className="relative h-44 w-full overflow-hidden sm:h-48">
                        <Image
                          src={imagePath}
                          alt={`${surface.label} surface preview`}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className={`object-cover transition duration-200 ${selected ? 'scale-[1.02]' : 'group-hover:scale-[1.04]'}`}
                        />
                      </div>
                      {selected && (
                        <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2f7777] bg-[#66cccc] text-white shadow-sm">
                          <i className="bx bx-check text-lg" aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div className="space-y-3 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-black tracking-[-0.03em] text-black">{surface.label}</span>
                        {!selected && (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white text-black/50">
                            <i className="bx bx-plus text-lg" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-5 text-black/60">{description}</p>
                      <div
                        className={`inline-flex items-center rounded-full border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                          selected
                            ? 'border-[#66cccc] bg-[#dff7f7] text-[#1f5f5f]'
                            : 'border-black/10 bg-[#f7f7f5] text-black/60'
                        }`}
                      >
                        {selected ? 'Selected' : 'Select'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {laptopSelectedSurfaces.length === 0 ? (
              <div className="rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                Select at least one laptop surface to continue.
              </div>
            ) : null}
          </div>
        )}

        {/* STEP 3 / STEP 4: Design and install flow */}
        {currentStep === 2 && category === 'phone' && (
          <div className={`builder-panel rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div className="mb-6">
              <h3 className="text-lg font-bold text-black">Your Phone</h3>
              <p className="text-sm text-black/60 mt-1">Enter your phone model or device name</p>
            </div>

            <label className="space-y-2">
              <span className="text-sm font-semibold text-black">Phone Model</span>
              <input
                type="text"
                value={phoneModel}
                onChange={(event) => {
                  markSelectionStarted();
                  setPhoneModel(event.target.value);
                }}
                placeholder="e.g. iPhone 15 Pro"
                className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
              />
            </label>
          </div>
        )}

        {currentStep === 3 && category === 'phone' && (
          <div className={`step-transition step-transition-${stepDirection}`}>
            {renderPhoneArtworkContent()}
          </div>
        )}

        {currentStep === 4 && category === 'laptop' && (
          <div className={`step-transition step-transition-${stepDirection}`}>
            {renderLaptopArtworkContent()}
          </div>
        )}

        {currentStep === 4 && category === 'controller' && (
          <div className={`builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div>
              <h3 className="text-lg font-bold text-black">Installation</h3>
              <p className="text-sm text-black/60 mt-1">How would you like it installed?</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(['professional', 'diy'] as InstallationOption[]).map((option) => {
                const isSelected = controllerInstallOption === option;

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      markSelectionStarted();
                      setControllerInstallOption(option);
                    }}
                    className={`relative rounded-3xl border-2 px-6 py-5 text-left font-bold transition-all duration-200 ${
                      isSelected
                        ? 'border-black bg-black text-white shadow-lg scale-105'
                        : 'border-black/20 bg-white text-black hover:border-black hover:shadow-md hover:scale-102'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-xl">{option === 'professional' ? '🔧' : '✋'}</div>
                      <div>
                        <div className="text-base font-bold">{option === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</div>
                        <div className={`text-xs mt-1 ${isSelected ? 'text-white/80' : 'text-black/60'}`}>
                          {option === 'professional' ? 'Free' : '- ₦500 discount'}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="absolute top-3 right-3 text-white">
                        <i className="bx bx-check text-2xl" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {currentStep === 3 && category === 'controller' && (
          <div className={`step-transition step-transition-${stepDirection}`}>
            <div className="builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
              <div>
                <h3 className="text-lg font-bold text-black">Controller Design</h3>
                <p className="text-sm text-black/60 mt-1">Choose artwork and optional gamer tag</p>
              </div>

              <div className="space-y-4 rounded-3xl border border-black/10 bg-[#f7f7f5] p-4 sm:p-5">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-black/70">Choose one design format</p>
                  <p className="mt-1 text-xs text-black/55">Select one option below.</p>
                </div>

                <div className="hidden sm:grid sm:grid-cols-3">
                  {(['gallery', 'upload', 'color'] as const).map((option) => {
                    const isActive = controllerDesignSourceMode === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setControllerDesignSourceMode(option);
                          if (option === 'gallery') {
                            setControllerArtworkFile(null);
                          }
                          if (option !== 'color') {
                            setControllerDesignPreviewUrl('');
                          }
                        }}
                        className={`group relative flex min-w-0 flex-1 items-center justify-center rounded-2xl border px-2 py-2 text-center transition-all duration-200 sm:block sm:overflow-hidden sm:border-2 sm:bg-white sm:p-0 sm:text-left ${
                          isActive
                            ? 'border-[#66cccc] bg-[#f4fbfb] shadow-[0_0_0_1px_rgba(102,204,204,0.25)] sm:shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                            : 'border-black/15 bg-white hover:border-black/30'
                        }`}
                      >
                        <div className="relative hidden h-28 items-center justify-center overflow-hidden rounded-t-xl bg-gradient-to-br from-[#f0f1ee] to-[#e8e8e5] sm:flex">
                          <div className="text-center">
                            <div className="mb-1 text-3xl text-black/20">
                              <i className={`bx ${option === 'upload' ? 'bx-upload' : option === 'gallery' ? 'bx-palette' : 'bx-droplet'}`} />
                            </div>
                            <p className="text-xs text-black/40">{option === 'upload' ? 'Upload' : option === 'gallery' ? 'Gallery' : 'Color'}</p>
                          </div>
                        </div>
                        <div className="sm:space-y-2 sm:p-3">
                          <span className="text-xs font-bold text-black sm:text-sm">{option === 'upload' ? 'Upload' : option === 'gallery' ? 'Gallery' : 'Color'}</span>
                          <p className="hidden text-xs text-black/60 sm:block">
                            {option === 'upload' ? 'Use your own artwork' : option === 'gallery' ? 'Choose a STUN-FI design' : 'Solid or gradient'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-1 rounded-2xl bg-[#efefef] p-1 sm:hidden" role="radiogroup" aria-label="Controller artwork source">
                  {(['gallery', 'upload', 'color'] as const).map((option) => {
                    const isActive = controllerDesignSourceMode === option;

                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setControllerDesignSourceMode(option);
                          if (option === 'gallery') {
                            setControllerArtworkFile(null);
                          }
                          if (option !== 'color') {
                            setControllerDesignPreviewUrl('');
                          }
                        }}
                        className={`min-w-0 flex-1 rounded-xl px-2 py-2 text-xs font-bold transition ${
                          isActive ? 'bg-black text-white shadow-sm' : 'text-black/65 hover:text-black'
                        }`}
                      >
                        {option === 'upload' ? 'Upload' : option === 'gallery' ? 'Gallery' : 'Color'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {controllerDesignSourceMode === 'upload' && (
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-black">Your Artwork</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => handleArtworkFileChange(category, event.target.files?.[0] ?? null)}
                    className="hidden"
                    id={`${category}-artwork`}
                  />
                  <label htmlFor={`${category}-artwork`} className="inline-flex w-full cursor-pointer items-center justify-between rounded-2xl border border-dashed border-black/20 bg-white px-4 py-3 text-sm font-medium text-black transition hover:border-black/40">
                    <span>{controllerArtworkLabel}</span>
                    <span className="text-black/60">Browse</span>
                  </label>
                  {controllerArtworkFile && (
                    <button
                      type="button"
                      onClick={() => openDesignPreview('controller', URL.createObjectURL(controllerArtworkFile), { title: 'Controller design preview' })}
                      className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
                    >
                      <i className="bx bx-show-alt" /> Preview selected design
                    </button>
                  )}
                </label>
              )}

              {controllerDesignSourceMode === 'gallery' && (
                <label className="space-y-2">
                  <span className="text-sm font-semibold text-black">Gallery Artwork</span>
                  <select
                    value={controllerArtworkCatalog}
                    onChange={(event) => {
                      setControllerArtworkCatalog(event.target.value);
                      setControllerDesignSourceMode(event.target.value ? 'gallery' : null);
                      if (event.target.value) setControllerArtworkFile(null);
                    }}
                    className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                  >
                    <option value="">Select artwork</option>
                    {ARTWORK_CATALOG.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {controllerArtworkCatalog && (
                    <button
                      type="button"
                      onClick={() => openDesignPreview('controller', '', {
                        background: {
                          'abstract-wave': 'linear-gradient(135deg, #38bdf8 0%, #a78bfa 45%, #f9a8d4 100%)',
                          'neon-grid': 'linear-gradient(135deg, #0f172a 0%, #22d3ee 50%, #84cc16 100%)',
                          'safari-print': 'linear-gradient(135deg, #facc15 0%, #f97316 30%, #15803d 100%)',
                        }[controllerArtworkCatalog] || '#d4d4d8',
                        title: 'Controller design preview',
                      })}
                      className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
                    >
                      <i className="bx bx-show-alt" /> Preview selected design
                    </button>
                  )}
                </label>
              )}

              {controllerDesignSourceMode === 'color' && (
                <div className="rounded-2xl border border-black/10 bg-white p-4 space-y-3">
                  <div className="overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                    <div
                      className="h-40 w-full"
                      style={{ background: controllerDesignPreviewUrl || '#ffffff' }}
                      aria-label="Controller color design preview"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => openDesignPreview('controller', '', { background: controllerDesignPreviewUrl || '#ffffff', title: 'Controller design preview' })}
                    className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-xs font-bold text-black transition hover:border-black/30"
                  >
                    <i className="bx bx-show-alt" /> Preview selected design
                  </button>

                  <div className="flex gap-1 rounded-xl bg-[#efefef] p-1 w-auto">
                    <button
                      type="button"
                      onClick={() => setControllerColorDesignType('solid')}
                      className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${controllerColorDesignType === 'solid' ? 'bg-black text-white' : 'text-black/70'}`}
                    >
                      Solid
                    </button>
                    <button
                      type="button"
                      onClick={() => setControllerColorDesignType('gradient')}
                      className={`min-h-9 rounded-lg px-3 py-1 text-xs font-bold transition ${controllerColorDesignType === 'gradient' ? 'bg-black text-white' : 'text-black/70'}`}
                    >
                      Gradient
                    </button>
                  </div>

                  {controllerColorDesignType === 'solid' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={controllerSolidColor}
                          onChange={(e) => {
                            const next = e.target.value;
                            setControllerSolidColor(next);
                            setControllerDesignPreviewUrl(next);
                          }}
                          className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={controllerSolidColor}
                          onChange={(e) => {
                            const next = e.target.value;
                            setControllerSolidColor(next);
                            setControllerDesignPreviewUrl(next);
                          }}
                          className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                        />
                      </div>
                      <div className="h-16 rounded-lg border border-black/10" style={{ backgroundColor: controllerSolidColor }} />
                    </div>
                  )}

                  {controllerColorDesignType === 'gradient' && (
                    <div className="space-y-2">
                      <div className="space-y-1.5">
                        <span className="text-xs text-black/60 font-semibold">Color 1</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={controllerGradientColor1}
                            onChange={(e) => {
                              const next = e.target.value;
                              setControllerGradientColor1(next);
                              setControllerDesignPreviewUrl(`linear-gradient(to ${controllerGradientDirection}, ${next}, ${controllerGradientColor2})`);
                            }}
                            className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={controllerGradientColor1}
                            onChange={(e) => {
                              const next = e.target.value;
                              setControllerGradientColor1(next);
                              setControllerDesignPreviewUrl(`linear-gradient(to ${controllerGradientDirection}, ${next}, ${controllerGradientColor2})`);
                            }}
                            className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs text-black/60 font-semibold">Color 2</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={controllerGradientColor2}
                            onChange={(e) => {
                              const next = e.target.value;
                              setControllerGradientColor2(next);
                              setControllerDesignPreviewUrl(`linear-gradient(to ${controllerGradientDirection}, ${controllerGradientColor1}, ${next})`);
                            }}
                            className="h-10 w-12 rounded-lg border border-black/10 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={controllerGradientColor2}
                            onChange={(e) => {
                              const next = e.target.value;
                              setControllerGradientColor2(next);
                              setControllerDesignPreviewUrl(`linear-gradient(to ${controllerGradientDirection}, ${controllerGradientColor1}, ${next})`);
                            }}
                            className="flex-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-mono uppercase"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs text-black/60 font-semibold">Direction</span>
                        <div className="grid grid-cols-5 gap-1">
                          {(['left', 'top-left', 'top', 'top-right', 'right'] as const).map((dir) => (
                            <button
                              key={dir}
                              type="button"
                              onClick={() => {
                                setControllerGradientDirection(dir);
                                setControllerDesignPreviewUrl(`linear-gradient(to ${dir}, ${controllerGradientColor1}, ${controllerGradientColor2})`);
                              }}
                              className={`h-8 rounded-lg text-xs font-bold transition ${controllerGradientDirection === dir ? 'bg-black text-white' : 'border border-black/10 bg-white text-black'}`}
                            >
                              {dir === 'left' && '←'}
                              {dir === 'top-left' && '↖'}
                              {dir === 'top' && '↑'}
                              {dir === 'top-right' && '↗'}
                              {dir === 'right' && '→'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div
                        className="h-16 rounded-lg border border-black/10 transition-all"
                        style={{
                          background: `linear-gradient(to ${controllerGradientDirection}, ${controllerGradientColor1}, ${controllerGradientColor2})`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                {!controllerTagToggle ? (
                  <button
                    type="button"
                    onClick={() => setControllerTagToggle(true)}
                    className="w-full rounded-2xl border border-black/10 bg-[#f7f7f5] px-4 py-3 text-sm text-black/70 transition hover:border-black"
                  >
                    <i className="bx bx-plus mr-2" />Add gamer tag
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-black">Gamer Tag</span>
                      <button
                        type="button"
                        onClick={() => {
                          setControllerTagToggle(false);
                          setControllerGamerTag('');
                        }}
                        className="text-sm text-red-600 hover:text-red-700"
                      >
                        <i className="bx bx-x" />Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={controllerGamerTag}
                      onChange={(event) => {
                        markSelectionStarted();
                        setControllerGamerTag(event.target.value);
                      }}
                      placeholder="Enter gamer tag"
                      className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-black outline-none focus:border-black"
                      autoFocus
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {currentStep === 3 && category === 'others' && (
          <div className="builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h3 className="text-lg font-bold text-black">Reference Photo</h3>
              <p className="text-sm text-black/60 mt-1">Upload a reference image for your item</p>
            </div>

            <label className="space-y-2">
              <span className="text-sm font-semibold text-black">Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={(event) => handleArtworkFileChange('photo', event.target.files?.[0] ?? null)}
                className="hidden"
                id="others-photo"
              />
              <label htmlFor="others-photo" className="inline-flex w-full cursor-pointer items-center justify-between rounded-2xl border border-dashed border-black/20 bg-white px-4 py-3 text-sm font-medium text-black transition hover:border-black/40">
                <span>{photoFile?.name || 'Upload reference photo'}</span>
                <span className="text-black/60">Browse</span>
              </label>
            </label>
          </div>
        )}

        {currentStep === 4 && category === 'phone' && (
          <div className={`builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div>
              <h3 className="text-lg font-bold text-black">Installation</h3>
              <p className="text-sm text-black/60 mt-1">How would you like it installed?</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(['professional', 'diy'] as InstallationOption[]).map((option) => {
                const isSelected = phoneInstallOption === option;

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      markSelectionStarted();
                      setPhoneInstallOption(option);
                    }}
                    className={`relative rounded-3xl border-2 px-6 py-5 text-left font-bold transition-all duration-200 ${
                      isSelected
                        ? 'border-black bg-black text-white shadow-lg scale-105'
                        : 'border-black/20 bg-white text-black hover:border-black hover:shadow-md hover:scale-102'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="text-xl">{option === 'professional' ? '🔧' : '✋'}</div>
                      <div>
                        <div className="text-base font-bold">{option === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</div>
                        <div className={`text-xs mt-1 ${isSelected ? 'text-white/80' : 'text-black/60'}`}>
                          {option === 'professional' ? 'Free' : '- ₦500 discount'}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="absolute top-3 right-3 text-white">
                        <i className="bx bx-check text-2xl" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 5: Finish */}
        {currentStep === 5 && category === 'laptop' && (
          <div className={`builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div>
              <h3 className="text-lg font-bold text-black">Choose finish</h3>
              <p className="text-sm text-black/60 mt-1">Select the finish for your selected item or surfaces.</p>
            </div>

            {category === 'laptop' ? (
              <div className="space-y-4">
                {laptopSelectedSurfaces.map((surface) => (
                  <div key={surface} className="rounded-2xl border border-black/10 bg-[#f7f7f5] p-3 sm:p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-black">{LAPTOP_SURFACES.find((item) => item.value === surface)?.label ?? surface}</span>
                      <span className="text-xs font-semibold text-black/55">{getFinishLabel(laptopFinishes[surface])}</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(['shiny-stones', 'standard'] as FinishType[]).map((finish) => (
                        <button
                          key={finish}
                          type="button"
                          onClick={() => {
                            markSelectionStarted();
                            setLaptopFinishes((current) => ({ ...current, [surface]: finish }));
                          }}
                          className={`group relative flex overflow-hidden rounded-2xl border-2 bg-white p-0 text-left transition-all duration-200 sm:block ${
                            laptopFinishes[surface] === finish
                              ? 'border-[#66cccc] bg-[#f4fbfb] shadow-[0_0_0_1px_rgba(102,204,204,0.25)]'
                              : 'border-black/15 text-black hover:border-black/45 hover:bg-[#fafaf9]'
                          }`}
                        >
                          <span className="relative block h-24 w-28 shrink-0 overflow-hidden rounded-l-xl bg-[#f0f1ee] sm:h-44 sm:w-full sm:rounded-l-none sm:rounded-t-xl">
                            <Image
                              src={finish === 'shiny-stones' ? '/img/Shiny.png' : '/img/Standard%20(1).png'}
                              alt=""
                              fill
                              sizes="(max-width: 640px) 50vw, 25vw"
                              className={`object-cover transition duration-200 ${laptopFinishes[surface] === finish ? 'scale-[1.02]' : 'group-hover:scale-[1.04]'}`}
                              aria-hidden="true"
                            />
                            {laptopFinishes[surface] === finish ? <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#2f7777] bg-[#66cccc] text-white shadow-sm"><i className="bx bx-check text-lg" aria-hidden="true" /></span> : null}
                          </span>
                          <span className="flex flex-1 flex-col justify-center space-y-1 p-3 sm:block">
                            <span className="block text-sm font-black">{getFinishLabel(finish)}</span>
                            <span className="block text-xs font-medium text-black/55">{finish === 'shiny-stones' ? '+ ₦500' : 'Save ₦500'}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : category === 'phone' || category === 'controller' ? (
              <div className="rounded-2xl border border-black/10 bg-[#f7f7f5] p-4 text-sm text-black/70">
                {category === 'phone'
                  ? 'Phone skins use the single-skin product with optional custom text. No separate finish selector is needed.'
                  : 'Controller skins use the standard PS3/PS4 product structure. Optional gamer tag is configured in the previous step.'}
              </div>
            ) : (
              <p className="rounded-2xl border border-black/10 bg-[#f7f7f5] px-4 py-3 text-sm text-black/60">Finish selection is not required for custom items.</p>
            )}
          </div>
        )}

        {/* STEP 6: Install */}
        {currentStep === 6 && category === 'laptop' && (
          <div className={`builder-panel space-y-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-6 step-transition step-transition-${stepDirection}`}>
            <div>
              <h3 className="text-lg font-bold text-black">Installation</h3>
              <p className="text-sm text-black/60 mt-1">How would you like it installed?</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {(['professional', 'diy'] as InstallationOption[]).map((option) => {
                const isSelected = laptopInstallOption === option;

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      markSelectionStarted();
                      setLaptopInstallOption(option);
                    }}
                      className={`relative rounded-3xl border-2 px-6 py-5 text-left font-bold transition-all duration-200 ${
                        isSelected
                          ? 'border-black bg-black text-white shadow-lg scale-105'
                          : 'border-black/20 bg-white text-black hover:border-black hover:shadow-md hover:scale-102'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-xl">{option === 'professional' ? '🔧' : '✋'}</div>
                        <div>
                          <div className="text-base font-bold">{option === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</div>
                          <div className={`text-xs mt-1 ${isSelected ? 'text-white/80' : 'text-black/60'}`}>
                            {option === 'professional' ? 'Free' : '- ₦500 discount'}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <div className="absolute top-3 right-3 text-white">
                          <i className="bx bx-check text-2xl" />
                        </div>
                      )}
                    </button>
                  );
              })}
            </div>
          </div>
        )}

        {/* Review */}
        {currentStep === maxVisibleStep && (
          <div className={`step-transition step-transition-${stepDirection} space-y-6`}>
            <div className="builder-panel rounded-3xl border border-black/10 bg-[#f7f7f5] p-5 sm:p-6">
              <h3 className="mb-4 text-lg font-bold text-black">Review Your Order</h3>

              <div className="space-y-3 border-b border-black/10 pb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-black/60">Name</span>
                  <span className="font-semibold text-black">{clientName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-black/60">Phone</span>
                  <span className="font-semibold text-black">{phoneNumber}</span>
                </div>
                <div className="flex justify-between text-sm border-t border-black/10 pt-3 mt-3">
                  <span className="text-black/60">Category</span>
                  <span className="font-semibold text-black capitalize">{category}</span>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-[#2f7777]">Your selections</h4>

                {category === 'laptop' && (
                  <>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Laptop model</span>
                      <span className="text-right font-semibold text-black">{laptopModel}</span>
                    </div>
                    <div className="space-y-2">
                      <span className="text-sm text-black/60">Surfaces</span>
                      {laptopSelectedSurfaces.map((surface) => (
                        <div key={surface} className="rounded-2xl border border-black/10 bg-white px-3 py-2 text-sm">
                          <div className="flex justify-between gap-4">
                            <span className="font-semibold text-black">
                              {LAPTOP_SURFACES.find((option) => option.value === surface)?.label ?? surface}
                            </span>
                            <span className="text-black/60">
                              {getFinishLabel(laptopFinishes[surface])}
                            </span>
                          </div>
                          <div className="mt-3 overflow-hidden rounded-xl border border-black/10 bg-[#f7f7f5]">
                            {surfaceDesignSourceMode[surface] === 'color' ? (
                              <div
                                className="h-24 w-full"
                                style={{ background: surfaceDesigns[surface]?.previewUrl || '#ffffff' }}
                                aria-label={`${LAPTOP_SURFACES.find((option) => option.value === surface)?.label ?? 'Surface'} color design preview`}
                              />
                            ) : surfaceDesigns[surface]?.previewUrl ? (
                              <img
                                src={surfaceDesigns[surface].previewUrl}
                                alt={`${LAPTOP_SURFACES.find((option) => option.value === surface)?.label ?? 'Surface'} chosen artwork`}
                                className="h-24 w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-16 items-center justify-center text-xs text-black/45">No artwork preview</div>
                            )}
                          </div>
                          <div className="mt-2 text-xs text-black/55">
                            {surfaceDesignSourceMode[surface] === 'gallery' && 'Gallery artwork'}
                            {surfaceDesignSourceMode[surface] === 'upload' && 'Your own artwork'}
                            {surfaceDesignSourceMode[surface] === 'color' && 'Color design'}
                            {!surfaceDesignSourceMode[surface] && 'No artwork selected'}
                          </div>
                          {laptopTexts[surface].trim() && (
                            <div className="mt-2 rounded-xl border border-[#9adada] bg-[#edf9f9] px-3 py-2 text-xs font-semibold text-[#2f7777]">
                              Text: {laptopTexts[surface]}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Installation</span>
                      <span className="font-semibold text-black">{laptopInstallOption === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</span>
                    </div>
                  </>
                )}

                {category === 'phone' && (
                  <>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Phone model</span>
                      <span className="text-right font-semibold text-black">{phoneModel || 'Not selected'}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Product</span>
                      <span className="text-right font-semibold text-black">Phone skin</span>
                    </div>
                    <div className="space-y-3">
                      <span className="text-sm text-black/60">Artwork preview</span>
                      <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#f7f7f5]">
                        {phoneDesignSourceMode === 'color' ? (
                          <div
                            className="h-24 w-full"
                            style={{ background: phoneDesignPreviewUrl || '#ffffff' }}
                            aria-label="Phone artwork review preview"
                          />
                        ) : phoneArtworkCatalog || phoneDesignPreviewUrl || phoneArtworkFile ? (
                          <img
                            src={phoneArtworkCatalog || phoneDesignPreviewUrl || URL.createObjectURL(phoneArtworkFile as File)}
                            alt="Phone artwork review preview"
                            className="h-24 w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-24 items-center justify-center text-xs text-black/45">No artwork preview</div>
                        )}
                      </div>
                    </div>
                    {phoneCustomText.trim() && (
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-black/60">Custom text</span>
                        <span className="text-right font-semibold text-black">{phoneCustomText}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Installation</span>
                      <span className="font-semibold text-black">{phoneInstallOption === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</span>
                    </div>
                  </>
                )}

                {category === 'controller' && (
                  <>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Controller</span>
                      <span className="text-right font-semibold text-black">{CONTROLLER_SUBTYPES.find((option) => option.value === controllerSubtype)?.label}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Artwork</span>
                      <span className="text-right font-semibold text-black">{controllerArtworkCatalog || controllerArtworkFile?.name || 'Not selected'}</span>
                    </div>
                    {controllerGamerTag.trim() && (
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-black/60">Gamer tag</span>
                        <span className="text-right font-semibold text-black">{controllerGamerTag}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Installation</span>
                      <span className="font-semibold text-black">{controllerInstallOption === 'professional' ? 'Professional fitting' : 'Apply it yourself'}</span>
                    </div>
                  </>
                )}

                {category === 'others' && (
                  <>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Item</span>
                      <span className="text-right font-semibold text-black">{itemName}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-black/60">Instructions</span>
                      <span className="max-w-[65%] text-right font-semibold text-black">{instructions}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div id="price-section" className="builder-summary rounded-3xl border border-black/10 bg-[#fafafa] p-5 sm:p-6">
              <div className="flex flex-col gap-4 border-b border-black/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#2f7777]">Your skin</p>
                  <h3 className="mt-2 text-2xl font-black tracking-[-0.03em] text-black">Order summary</h3>
                </div>
                <div className={`rounded-full px-4 py-2 text-sm font-bold ${pricingQuotePending ? 'border border-amber-200 bg-amber-50 text-amber-900' : 'bg-black text-white'}`}>
                  {pricingQuotePending ? 'Quote required' : formatCurrency(pricing.total)}
                </div>
              </div>
              <div className="mt-6 space-y-2">
                {pricing.lineItems.length === 0 ? (
                  <div className="text-sm text-black/60 py-4">No items selected yet</div>
                ) : (
                  <>
                    {pricing.lineItems.map((item, index) => {
                      const isAdjustment = item.price < 0;
                      const isLast = index === pricing.lineItems.length - 1;
                      return (
                        <div
                          key={`${item.label}-${index}`}
                          className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition ${
                            isAdjustment
                              ? 'border-green-200 bg-green-50'
                              : 'border-black/10 bg-white hover:border-black/20'
                          } ${isLast ? 'border-t-2 border-black/20 mt-3 pt-4' : ''}`}
                        >
                          <span className={`text-sm ${isAdjustment ? 'text-green-700 font-medium' : 'text-black/80'}`}>
                            {item.label}
                          </span>
                          <span
                            className={`text-sm font-semibold ${
                              isAdjustment ? 'text-green-700' : 'text-black'
                            }`}
                          >
                            {item.price >= 0 ? formatCurrency(item.price) : `- ${formatCurrency(Math.abs(item.price))}`}
                          </span>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
              <div className="mt-6 space-y-4 border-t border-black/10 pt-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-[#2f7777]">Contact Details</h4>
                  <p className="mt-2 text-sm text-black/60">Where should we reach you about your order?</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-black">Full Name</span>
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={clientName}
                      onChange={(event) => {
                        markSelectionStarted();
                        const nextValue = event.target.value;
                        setClientName(nextValue);
                        if (customerTouched.name) {
                          setCustomerValidation((current) => ({ ...current, name: !nextValue.trim() }));
                        }
                        if (submissionResult) {
                          setSubmissionResult(null);
                        }
                      }}
                      onBlur={() => {
                        const errors = getCustomerFieldErrors();
                        setCustomerTouched((current) => ({ ...current, name: true }));
                        setCustomerValidation((current) => ({ ...current, name: errors.name }));
                      }}
                      placeholder="Input your name"
                      className={`w-full rounded-2xl border bg-white px-4 py-3 text-black outline-none focus:border-black ${
                        customerTouched.name && customerValidation.name ? 'border-red-500 bg-red-50' : 'border-black/10 bg-white'
                      }`}
                    />
                    {customerTouched.name && customerValidation.name ? <p className="text-xs text-red-600">Name is required.</p> : null}
                  </label>
                  <label className="space-y-2">
                    <span className="text-sm font-semibold text-black">Phone Number</span>
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      value={phoneNumber}
                      onChange={(event) => {
                        markSelectionStarted();
                        const nextValue = event.target.value;
                        setPhoneNumber(nextValue);
                        if (customerTouched.phone) {
                          const nextDigits = nextValue.replace(/\D/g, '');
                          setCustomerValidation((current) => ({ ...current, phone: nextDigits.length < 10 || nextDigits.length > 15 }));
                        }
                        if (submissionResult) {
                          setSubmissionResult(null);
                        }
                      }}
                      onBlur={() => {
                        const errors = getCustomerFieldErrors();
                        setCustomerTouched((current) => ({ ...current, phone: true }));
                        setCustomerValidation((current) => ({ ...current, phone: errors.phone }));
                      }}
                      placeholder="Input your phone number"
                      className={`w-full rounded-2xl border bg-white px-4 py-3 text-black outline-none focus:border-black ${
                        customerTouched.phone && customerValidation.phone ? 'border-red-500 bg-red-50' : 'border-black/10 bg-white'
                      }`}
                    />
                    {customerTouched.phone && customerValidation.phone ? (
                      <p className="text-xs text-red-600">Please enter a valid phone number with 10–15 digits.</p>
                    ) : null}
                  </label>
                </div>
              </div>
              <div className="mt-6 flex flex-col gap-5 border-t border-black/10 pt-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.2em] text-black/50">Total</div>
                  <div className="mt-1 text-3xl font-black tracking-[-0.04em] text-black">
                    {pricingQuotePending ? 'Custom quote' : formatCurrency(pricing.total)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="min-h-12 rounded-full bg-[#66cccc] px-6 py-4 text-sm font-bold text-black transition hover:bg-[#8de0e0] focus:outline-none focus:ring-2 focus:ring-[#2f8f8f] disabled:cursor-not-allowed disabled:bg-black/40"
                >
                  {isSubmitting ? 'Booking your skin...' : 'Book My Skin'}
                </button>
              </div>
              {submissionResult ? (
                <p
                  className={`mt-4 rounded-2xl border px-3 py-2 text-sm font-medium ${
                    submissionType === 'success'
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {submissionResult}
                </p>
              ) : null}
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex flex-col gap-3 border-t border-black/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          {currentStep > 1 && (
            <button
              type="button"
              onClick={handleBack}
              className="min-h-11 rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-bold text-black transition hover:border-black"
            >
              ← Back
            </button>
          )}

          {currentStep < maxVisibleStep && (
            <button
              type="button"
              onClick={handleContinue}
              className="min-h-11 rounded-full bg-[#66cccc] px-6 py-3 text-sm font-bold text-black transition hover:bg-[#8de0e0] disabled:cursor-not-allowed disabled:bg-black/20 disabled:text-black/40"
            >
              Continue →
            </button>
          )}
        </div>
      </div>

      {previewSurface && (previewImageUrl || previewBackground) ? (
        <LaptopPreviewModal
          imageUrl={previewImageUrl}
          background={previewBackground}
          deviceType={previewDeviceType}
          surface={previewSurface}
          title={previewTitle}
          onClose={handlePreviewClose}
        />
      ) : null}
    </section>
  );
}
