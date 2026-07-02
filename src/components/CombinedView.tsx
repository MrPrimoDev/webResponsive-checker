import { useState, useEffect, useCallback, useRef } from 'react';
import { Device, devices } from '../data/devices';
import { Loader2, AlertTriangle, ChevronDown, X, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';

interface CombinedViewProps {
  url: string;
}

/**
 * CombinedView component displays phone, desktop, and tablet in a 3D carousel
 * with smooth animations, lightbox on click, and auto-play functionality
 */
export default function CombinedView({ url }: CombinedViewProps) {
  // Get devices by type for selectors
  const phones = devices.filter(d => d.type === 'phone');
  const tablets = devices.filter(d => d.type === 'tablet');
  const desktops = [...devices.filter(d => d.type === 'desktop'), ...devices.filter(d => d.type === 'laptop')];

  // Selected devices state
  const [selectedPhone, setSelectedPhone] = useState<Device>(phones[0]);
  const [selectedTablet, setSelectedTablet] = useState<Device>(tablets[0]);
  const [selectedDesktop, setSelectedDesktop] = useState<Device>(desktops[0]);
  
  // Lightbox state - which device is shown fullscreen
  const [lightboxDevice, setLightboxDevice] = useState<Device | null>(null);
  
  // Carousel rotation angle (0, 120, 240 degrees for 3 positions)
  const [rotationAngle, setRotationAngle] = useState(0);
  
  // Carousel play state
  const [isCarouselPlaying, setIsCarouselPlaying] = useState(false);

  // Rotate carousel by 120 degrees (moves to next device)
  const rotateCarousel = useCallback(() => {
    setRotationAngle(prev => prev + 120);
  }, []);

  // Rotate carousel backward by 120 degrees (moves to previous device)
  const rotateCarouselReverse = useCallback(() => {
    setRotationAngle(prev => prev - 120);
  }, []);

  // Swipe / drag detection refs (shared by touch and mouse)
  const dragStartX = useRef<number | null>(null);
  const dragEndX = useRef<number | null>(null);
  const isDragging = useRef(false);

  // Touch handlers (mobile)
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    dragStartX.current = e.touches[0].clientX;
    dragEndX.current = null;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    dragEndX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (dragStartX.current === null || dragEndX.current === null) return;
    const delta = dragStartX.current - dragEndX.current;
    if (Math.abs(delta) > 50) {
      if (delta > 0) {
        rotateCarousel();
      } else {
        rotateCarouselReverse();
      }
    }
    dragStartX.current = null;
    dragEndX.current = null;
  }, [rotateCarousel, rotateCarouselReverse]);

  // Mouse handlers (desktop drag-to-swipe)
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    dragStartX.current = e.clientX;
    dragEndX.current = null;
    isDragging.current = true;
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging.current) return;
    dragEndX.current = e.clientX;
  }, []);

  const handleMouseUp = useCallback(() => {
    if (!isDragging.current) return;
    isDragging.current = false;
    if (dragStartX.current === null || dragEndX.current === null) return;
    const delta = dragStartX.current - dragEndX.current;
    if (Math.abs(delta) > 60) {
      if (delta > 0) {
        rotateCarousel();
      } else {
        rotateCarouselReverse();
      }
    }
    dragStartX.current = null;
    dragEndX.current = null;
  }, [rotateCarousel, rotateCarouselReverse]);

  const handleMouseLeave = useCallback(() => {
    if (isDragging.current) {
      handleMouseUp();
    }
  }, [handleMouseUp]);

  // Auto-rotate carousel when playing
  useEffect(() => {
    if (!isCarouselPlaying) return;
    
    const interval = setInterval(rotateCarousel, 3000);
    return () => clearInterval(interval);
  }, [isCarouselPlaying, rotateCarousel]);

  // Thickness depth for 3D box effect (in px, before scaling)
  const THICKNESS = 40;

  // Calculate scaled dimensions for a device (matches DevicePreview logic)
  const getDeviceDimensions = (device: Device) => {
    const totalHeight = device.height + device.bezelWidth * 2;
    const totalWidth = device.width + device.bezelWidth * 2;
    const scale = Math.min(420 / totalHeight, 0.35);
    return {
      w: totalWidth * scale,
      h: totalHeight * scale,
      d: THICKNESS * scale,
    };
  };

  // Get bezel edge color for thickness sides
  const getEdgeColor = (device: Device) => {
    switch (device.type) {
      case 'phone': return 'linear-gradient(to right, #0a0a0a, #1f1f1f, #0a0a0a)';
      case 'tablet': return 'linear-gradient(to right, #18181b, #27272a, #18181b)';
      case 'laptop': return 'linear-gradient(to right, #3a3a3a, #4a4a4a, #3a3a3a)';
      case 'desktop': return 'linear-gradient(to right, #09090b, #18181b, #09090b)';
      default: return 'linear-gradient(to right, #0a0a0a, #1f1f1f, #0a0a0a)';
    }
  };

  // Calculate position for each device based on rotation angle
  // Each device is 120 degrees apart on a circular path
  const getDeviceStyle = (deviceIndex: number) => {
    // Device positions: 0 = phone, 1 = desktop, 2 = tablet
    // Each starts at different angle: phone=0°, desktop=120°, tablet=240°
    const baseAngle = deviceIndex * 120;
    const currentAngle = baseAngle - rotationAngle;
    
    // Normalize angle to 0-360
    const normalizedAngle = ((currentAngle % 360) + 360) % 360;
    
    // Convert angle to radians for calculations
    const radians = (normalizedAngle * Math.PI) / 180;
    
    // Carousel radius (how far devices are from center)
    const radius = 280;
    
    // Calculate X position on circular path
    const translateX = Math.sin(radians) * radius;
    
    // Calculate Z position (depth) - front is 0, back is negative
    const translateZ = Math.cos(radians) * 150 - 150;
    
    // Calculate Y rotation (devices face center) - increased from 0.3 to 0.6 for more dramatic angle
    const rotateY = -normalizedAngle * 0.6;
    
    // Scale based on Z position (closer = bigger)
    const scale = 0.7 + (Math.cos(radians) + 1) * 0.2;
    
    // Opacity based on position (front is fully visible)
    const opacity = 0.5 + (Math.cos(radians) + 1) * 0.25;
    
    // Z-index based on Z position
    const zIndex = Math.round((Math.cos(radians) + 1) * 10);
    
    return {
      transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg)`,
      opacity,
      zIndex,
      scale,
    };
  };

  // Get device by index (0=phone, 1=desktop, 2=tablet)
  const getDeviceByIndex = (index: number): Device => {
    switch (index) {
      case 0: return selectedPhone;
      case 1: return selectedDesktop;
      case 2: return selectedTablet;
      default: return selectedDesktop;
    }
  };

  // Get device label by index
  const getDeviceLabel = (index: number): string => {
    switch (index) {
      case 0: return 'Phone';
      case 1: return 'Desktop';
      case 2: return 'Tablet';
      default: return '';
    }
  };

  // Handle device click - open lightbox
  const handleDeviceClick = (device: Device) => {
    setLightboxDevice(device);
    setIsCarouselPlaying(false); // Pause carousel when opening lightbox
  };

  // Close lightbox
  const closeLightbox = () => {
    setLightboxDevice(null);
  };

  return (
    <div className="w-full">
      {/* Device Selectors Row */}
      <div className="flex flex-wrap justify-center gap-4 mb-6">
        {/* Phone Selector */}
        <DeviceSelector
          label="Phone"
          devices={phones}
          selected={selectedPhone}
          onChange={setSelectedPhone}
        />
        
        {/* Desktop/Laptop Selector */}
        <DeviceSelector
          label="Desktop / Laptop"
          devices={desktops}
          selected={selectedDesktop}
          onChange={setSelectedDesktop}
        />
        
        {/* Tablet Selector */}
        <DeviceSelector
          label="Tablet"
          devices={tablets}
          selected={selectedTablet}
          onChange={setSelectedTablet}
        />
      </div>

      {/* Carousel Controls */}
      <div className="flex justify-center gap-3 mb-6">
        {/* Play/Pause Button */}
        <button
          onClick={() => setIsCarouselPlaying(!isCarouselPlaying)}
          className={`
            flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all
            ${isCarouselPlaying
              ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/25'
              : 'bg-slate-100 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
            }
          `}
        >
          {isCarouselPlaying ? (
            <>
              <Pause className="w-4 h-4" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Auto-Rotate
            </>
          )}
        </button>
      </div>

      {/* 3D Carousel with smooth animation */}
      <div 
        className="relative flex items-center justify-center py-8 min-h-[520px] overflow-hidden"
        style={{ perspective: '1200px', perspectiveOrigin: 'center center', touchAction: 'none', userSelect: 'none' }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        {/* Left edge arrow - previous device */}
        <button
          onClick={rotateCarouselReverse}
          className="absolute left-2 top-1/2 -translate-y-1/2 z-30 group"
          aria-label="Previous device"
        >
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-white/40 dark:bg-slate-800/40 backdrop-blur-md border border-slate-300/30 dark:border-slate-600/30 group-hover:bg-slate-100/60 dark:group-hover:bg-slate-700/60 group-hover:border-blue-500/40 transition-all duration-300 group-hover:scale-110 group-active:scale-95">
            <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors" />
          </div>
        </button>

        {/* Right edge arrow - next device */}
        <button
          onClick={rotateCarousel}
          className="absolute right-2 top-1/2 -translate-y-1/2 z-30 group"
          aria-label="Next device"
        >
          <div className="flex items-center justify-center w-12 h-12 rounded-full bg-white/40 dark:bg-slate-800/40 backdrop-blur-md border border-slate-300/30 dark:border-slate-600/30 group-hover:bg-slate-100/60 dark:group-hover:bg-slate-700/60 group-hover:border-blue-500/40 transition-all duration-300 group-hover:scale-110 group-active:scale-95">
            <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-300 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors" />
          </div>
        </button>

        {/* Render all 3 devices with calculated 3D positions */}
        {[0, 1, 2].map((deviceIndex) => {
          const device = getDeviceByIndex(deviceIndex);
          const style = getDeviceStyle(deviceIndex);
          const label = getDeviceLabel(deviceIndex);
          const { scale: _scale, ...positionStyle } = style;
          
          return (
            <div
              key={`device-${deviceIndex}-${device.name}`}
              className="absolute cursor-pointer"
              style={{
                ...positionStyle,
                transformStyle: 'preserve-3d',
                transition: 'all 1s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
              onClick={() => handleDeviceClick(device)}
            >
              {/* Scaling wrapper - applies scale inside the 3D context */}
              <div style={{ transformStyle: 'preserve-3d', transform: `scale(${_scale})` }}>
              {(() => {
                const { w, h, d } = getDeviceDimensions(device);
                const edgeColor = getEdgeColor(device);
                const halfW = w / 2;
                const halfH = h / 2;
                const halfD = d / 2;
                return (
                  <div style={{ position: 'absolute', top: 0, left: 0, width: w, height: h, transformStyle: 'preserve-3d' }}>
                    {/* Back face */}
                    <div style={{
                      position: 'absolute',
                      top: 0, left: 0,
                      width: w, height: h,
                      background: edgeColor,
                      borderRadius: '8px',
                      boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.04)',
                      transform: `translateZ(-${halfD}px)`,
                      backfaceVisibility: 'hidden',
                    }} />
                    {/* Right face */}
                    <div style={{
                      position: 'absolute',
                      top: 0, left: halfW - halfD,
                      width: d, height: h,
                      background: edgeColor,
                      borderRadius: '0 4px 4px 0',
                      boxShadow: 'inset -2px 0 4px rgba(0,0,0,0.3)',
                      transform: `rotateY(90deg) translateZ(${halfW}px)`,
                      backfaceVisibility: 'hidden',
                    }} />
                    {/* Left face */}
                    <div style={{
                      position: 'absolute',
                      top: 0, left: halfW - halfD,
                      width: d, height: h,
                      background: edgeColor,
                      borderRadius: '4px 0 0 4px',
                      boxShadow: 'inset 2px 0 4px rgba(0,0,0,0.3)',
                      transform: `rotateY(-90deg) translateZ(${halfW}px)`,
                      backfaceVisibility: 'hidden',
                    }} />
                    {/* Top face */}
                    <div style={{
                      position: 'absolute',
                      top: halfH - halfD, left: 0,
                      width: w, height: d,
                      background: edgeColor,
                      borderRadius: '4px 4px 0 0',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.3)',
                      transform: `rotateX(90deg) translateZ(${halfH}px)`,
                      backfaceVisibility: 'hidden',
                    }} />
                    {/* Bottom face */}
                    <div style={{
                      position: 'absolute',
                      top: halfH - halfD, left: 0,
                      width: w, height: d,
                      background: edgeColor,
                      borderRadius: '0 0 4px 4px',
                      boxShadow: 'inset 0 -2px 4px rgba(0,0,0,0.3)',
                      transform: `rotateX(-90deg) translateZ(${halfH}px)`,
                      backfaceVisibility: 'hidden',
                    }} />
                  </div>
                );
              })()}
              {/* Front face - pushed forward by half depth */}
              {(() => {
                const { d } = getDeviceDimensions(device);
                return (
                  <div style={{ transformStyle: 'preserve-3d', transform: `translateZ(${d / 2}px)` }}>
                    <DevicePreview 
                      device={device} 
                      url={url} 
                      maxHeight={420}
                      showLabel
                    />
                  </div>
                );
              })()}
              </div>
              {/* Device type label */}
              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-center">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/80 dark:bg-slate-800/50 px-3 py-1 rounded-full">
                  {label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Reflection/Shadow effect */}
      <div className="flex justify-center mt-4">
        <div className="w-3/4 h-8 bg-gradient-to-b from-blue-500/10 to-transparent rounded-full blur-xl" />
      </div>

      {/* Click hint */}
      <p className="text-center text-slate-500 dark:text-slate-500 text-sm mt-2">
        Click any device to view fullscreen
      </p>

      {/* Lightbox Modal */}
      {lightboxDevice && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center"
          onClick={closeLightbox}
        >
          {/* Blurred background */}
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" />
          
          {/* Close button */}
          <button
            onClick={closeLightbox}
            className="absolute top-4 right-4 z-50 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
          
          {/* Device info */}
          <div className="absolute top-4 left-4 z-50 text-white">
            <h2 className="text-xl font-semibold">{lightboxDevice.name}</h2>
            <p className="text-slate-400">{lightboxDevice.width} × {lightboxDevice.height}</p>
          </div>
          
          {/* Fullscreen device preview */}
          <div 
            className="relative z-40"
            onClick={(e) => e.stopPropagation()}
          >
            <DevicePreview 
              device={lightboxDevice} 
              url={url} 
              maxHeight={window.innerHeight * 0.8}
              isLightbox
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Device selector dropdown component
 */
interface DeviceSelectorProps {
  label: string;
  devices: Device[];
  selected: Device;
  onChange: (device: Device) => void;
}

function DeviceSelector({ label, devices, selected, onChange }: DeviceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1 text-center">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700/70 transition-colors min-w-[180px]"
      >
        <span className="flex-1 text-left text-sm text-slate-900 dark:text-white truncate">
          {selected.name}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {selected.width}×{selected.height}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      {/* Dropdown menu */}
      {isOpen && (
        <>
          {/* Backdrop to close dropdown */}
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => setIsOpen(false)} 
          />
          
          {/* Dropdown list */}
          <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl z-50 max-h-60 overflow-auto">
            {devices.map((device) => (
              <button
                key={device.name}
                onClick={() => {
                  onChange(device);
                  setIsOpen(false);
                }}
                className={`
                  w-full flex items-center justify-between px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors
                  ${selected.name === device.name ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'}
                `}
              >
                <span>{device.name}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {device.width}×{device.height}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Individual device preview with realistic frame
 */
interface DevicePreviewProps {
  device: Device;
  url: string;
  maxHeight: number;
  showLabel?: boolean;
  isLightbox?: boolean; // When true, allows larger scale and pointer events
}

function DevicePreview({ device, url, maxHeight, showLabel, isLightbox = false }: DevicePreviewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Reset loading state when URL changes
  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [url]);

  // Calculate scale to fit within maxHeight
  // For lightbox, allow larger scale; for normal view, cap at 0.35
  const totalHeight = device.height + device.bezelWidth * 2;
  const totalWidth = device.width + device.bezelWidth * 2;
  const maxScale = isLightbox ? 0.8 : 0.35;
  const scale = Math.min(maxHeight / totalHeight, maxScale);
  
  const scaledWidth = totalWidth * scale;
  const scaledHeight = totalHeight * scale;

  // Get bezel color based on device type
  const getBezelColor = () => {
    switch (device.type) {
      case 'phone':
        return 'bg-gradient-to-b from-gray-800 via-gray-900 to-gray-800';
      case 'tablet':
        return 'bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-900';
      case 'laptop':
        return 'bg-gradient-to-b from-gray-600 via-gray-700 to-gray-600';
      case 'desktop':
        return 'bg-gradient-to-br from-zinc-800 via-zinc-900 to-black';
      default:
        return 'bg-gray-800';
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Device Frame Container */}
      <div
        className="relative flex items-center justify-center"
        style={{ 
          width: `${scaledWidth}px`,
          height: `${scaledHeight}px`,
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          className={`relative ${getBezelColor()} shadow-2xl ring-1 ring-white/5`}
          style={{
            width: `${totalWidth}px`,
            height: `${totalHeight}px`,
            borderRadius: `${device.bezelRadius}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            padding: `${device.bezelWidth}px`,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.06), inset 0 2px 4px rgba(255,255,255,0.03)',
          }}
        >
          {/* Notch for modern iPhones */}
          {device.hasNotch && device.type === 'phone' && (
            <div 
              className="absolute top-0 left-1/2 -translate-x-1/2 bg-black rounded-b-3xl z-10"
              style={{ width: '150px', height: '34px' }}
            />
          )}

          {/* Dynamic Island for iPhone 14 Pro+ */}
          {device.hasDynamicIsland && (
            <div 
              className="absolute top-2 left-1/2 -translate-x-1/2 bg-black rounded-full z-10"
              style={{ width: '126px', height: '37px' }}
            />
          )}

          {/* Home Button for older devices */}
          {device.hasHomeButton && (
            <div 
              className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-gray-700 rounded-full border-2 border-gray-600 z-10"
              style={{ width: '40px', height: '40px' }}
            />
          )}

          {/* Laptop notch (MacBook Pro style) */}
          {device.hasNotch && device.type === 'laptop' && (
            <div 
              className="absolute top-0 left-1/2 -translate-x-1/2 bg-black rounded-b-lg z-10"
              style={{ width: '200px', height: '24px' }}
            />
          )}

          {/* Tablet front camera lens */}
          {device.type === 'tablet' && (
            <div 
              className="absolute top-1.5 left-1/2 -translate-x-1/2 rounded-full z-10"
              style={{
                width: '8px',
                height: '8px',
                background: 'radial-gradient(circle at 30% 30%, #2a2a2a, #050505)',
                boxShadow: 'inset 0 0 3px rgba(0,0,0,0.8), 0 0 1px rgba(255,255,255,0.05)',
              }}
            />
          )}

          {/* Desktop power LED */}
          {device.type === 'desktop' && (
            <div 
              className="absolute bottom-1.5 right-4 rounded-full z-10"
              style={{
                width: '4px',
                height: '4px',
                background: 'radial-gradient(circle, #22c55e, #16a34a)',
                boxShadow: '0 0 4px rgba(34,197,94,0.6)',
              }}
            />
          )}

          {/* Screen Area */}
          <div 
            className="relative bg-white overflow-hidden"
            style={{
              width: `${device.width}px`,
              height: `${device.height}px`,
              borderRadius: `${Math.max(device.bezelRadius - device.bezelWidth, 4)}px`,
            }}
          >
            {/* Loading Overlay */}
            {isLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 z-20">
                <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
              </div>
            )}

            {/* Error Overlay */}
            {hasError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 z-20 p-4">
                <AlertTriangle className="w-6 h-6 text-amber-500" />
                <p className="text-slate-600 text-xs text-center mt-1">Failed to load</p>
              </div>
            )}

            {/* Iframe Preview - allow interaction in lightbox mode */}
            <iframe
              src={url}
              title={`${device.name} preview`}
              className="w-full h-full border-0 bg-white"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
              onLoad={() => setIsLoading(false)}
              onError={() => {
                setIsLoading(false);
                setHasError(true);
              }}
              style={{ pointerEvents: isLightbox ? 'auto' : 'none' }}
            />

            {/* Screen glare overlay for larger screens */}
            {(device.type === 'desktop' || device.type === 'tablet') && !hasError && (
              <div 
                className="absolute inset-0 pointer-events-none z-[5]"
                style={{
                  background: 'linear-gradient(135deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.02) 40%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0.02) 60%, rgba(255,255,255,0) 100%)',
                }}
              />
            )}
          </div>

          {/* Side buttons for phones */}
          {device.type === 'phone' && (
            <>
              <div 
                className="absolute bg-gray-700 rounded-sm"
                style={{ right: '-3px', top: '120px', width: '3px', height: '60px' }}
              />
              <div 
                className="absolute bg-gray-700 rounded-sm"
                style={{ left: '-3px', top: '100px', width: '3px', height: '35px' }}
              />
              <div 
                className="absolute bg-gray-700 rounded-sm"
                style={{ left: '-3px', top: '145px', width: '3px', height: '35px' }}
              />
            </>
          )}

          {/* Laptop base - realistic hinge and trackpad hint */}
          {device.type === 'laptop' && (
            <div 
              className="absolute left-1/2 -translate-x-1/2"
              style={{
                bottom: `-${device.bezelWidth + 4}px`,
                width: `${totalWidth * 1.02}px`,
                height: '12px',
                background: 'linear-gradient(to bottom, #4a4a4a 0%, #3a3a3a 40%, #2a2a2a 100%)',
                borderRadius: '0 0 8px 8px',
                boxShadow: '0 4px 8px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
                clipPath: 'polygon(2% 0%, 98% 0%, 100% 100%, 0% 100%)',
              }}
            >
              <div 
                className="absolute bottom-0 left-1/2 -translate-x-1/2 bg-zinc-700 rounded-t-sm"
                style={{ width: '30%', height: '3px' }}
              />
            </div>
          )}

          {/* Photorealistic monitor stand */}
          {device.type === 'desktop' && (
            <div 
              className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center"
              style={{ bottom: `-${device.bezelWidth + 12}px` }}
            >
              {/* Stand neck - tapered metallic */}
              <div 
                className="bg-gradient-to-b from-zinc-600 via-zinc-700 to-zinc-800"
                style={{
                  width: '72px',
                  height: '56px',
                  clipPath: 'polygon(25% 0%, 75% 0%, 100% 100%, 0% 100%)',
                  boxShadow: 'inset -2px 0 4px rgba(0,0,0,0.3), inset 2px 0 4px rgba(255,255,255,0.08)',
                }}
              />
              {/* Base plate - flat oval */}
              <div 
                className="bg-gradient-to-b from-zinc-500 to-zinc-700 rounded-full"
                style={{
                  width: '220px',
                  height: '14px',
                  boxShadow: '0 6px 12px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,255,255,0.12)',
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Device Label */}
      {showLabel && (
        <div className="mt-3 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-white">{device.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{device.width} × {device.height}</p>
        </div>
      )}
    </div>
  );
}
