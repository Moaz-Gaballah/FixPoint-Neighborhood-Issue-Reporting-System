import { Component, ElementRef, OnDestroy, OnInit, ViewChild, input, output, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import * as L from 'leaflet';

@Component({
  selector: 'app-leaflet-map',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="map-container">
      <div 
        #mapElement 
        class="map"
        role="application"
        [attr.aria-label]="ariaLabel()"
        tabindex="0"
        (keydown)="onKeyDown($event)"
      ></div>
      
      <div class="map-controls">
        <button
          type="button"
          class="locate-btn"
          (click)="useCurrentLocation()"
          [disabled]="locating()"
          [attr.aria-label]="locating() ? 'Locating...' : 'Use my current location'"
        >
          <svg class="icon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v3m0 12v3m9-9h-3M6 12H3m9-6a6 6 0 100 12 6 6 0 000-12z" />
          </svg>
          <span>{{ locating() ? 'Locating...' : 'Use my location' }}</span>
        </button>
        
        <div class="coordinates">
          <p class="label">Pin coordinates</p>
          <p class="value" aria-live="polite">{{ formattedCoordinates }}</p>
        </div>
      </div>
      
      @if (locationMessage()) {
        <div role="status" class="message" [class.error]="locationError()">
          {{ locationMessage() }}
        </div>
      }
    </div>
  `,
  styles: [`
    .map-container {
      position: relative;
      width: 100%;
    }

    .map {
      width: 100%;
      height: 400px;
      border-radius: 16px;
      border: 1px solid var(--color-border);
      z-index: 1;
    }

    .map:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }

    .map-controls {
      margin-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    @media (min-width: 640px) {
      .map-controls {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
      }
    }

    .locate-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: 12px;
      border: 1px solid var(--color-border-strong);
      background: var(--color-surface);
      color: var(--color-ink);
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      cursor: pointer;
      transition: all 0.2s;
    }

    .locate-btn:hover:not(:disabled) {
      background: var(--color-surface-muted);
    }

    .locate-btn:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }

    .locate-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .locate-btn .icon {
      width: 16px;
      height: 16px;
      color: var(--color-primary);
    }

    .coordinates {
      text-align: left;
    }

    @media (min-width: 640px) {
      .coordinates {
        text-align: right;
      }
    }

    .coordinates .label {
      font-size: 12px;
      font-weight: 600;
      color: var(--color-ink-muted);
      margin: 0 0 4px 0;
    }

    .coordinates .value {
      font-size: 13px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--color-ink-secondary);
      margin: 0;
    }

    .message {
      margin-top: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      background: var(--color-primary-tint);
      color: var(--color-ink);
      font-size: 13px;
      font-weight: 500;
    }

    .message.error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `]
})
export class LeafletMapComponent implements OnInit, OnDestroy {
  // Inputs
  latitude = input.required<number>();
  longitude = input.required<number>();
  ariaLabel = input<string>('Interactive map for selecting issue location');
  
  // Outputs
  locationChange = output<{ lat: number; lng: number }>();
  
  // View child
  @ViewChild('mapElement', { static: true }) mapElement!: ElementRef<HTMLDivElement>;
  
  // State
  locating = input<boolean>(false);
  locationMessage = input<string | null>(null);
  locationError = input<boolean>(false);
  
  // Map instances
  private map: L.Map | null = null;
  private marker: L.Marker | null = null;
  
  // Formatted coordinates for display
  formattedCoordinates = '';

  constructor() {
    // Update formatted coordinates when lat/lng changes
    effect(() => {
      const lat = this.latitude();
      const lng = this.longitude();
      this.formattedCoordinates = this.formatCoordinates(lat, lng);
      
      // Update marker position if map is initialized
      if (this.marker && this.map) {
        this.marker.setLatLng([lat, lng]);
        this.map.setView([lat, lng], this.map.getZoom());
      }
    });
  }

  ngOnInit(): void {
    this.initializeMap();
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  private initializeMap(): void {
    // Fix Leaflet default icon path issue with Angular
    const iconRetinaUrl = 'assets/marker-icon-2x.png';
    const iconUrl = 'assets/marker-icon.png';
    const shadowUrl = 'assets/marker-shadow.png';
    
    L.Marker.prototype.options.icon = L.icon({
      iconRetinaUrl,
      iconUrl,
      shadowUrl,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      tooltipAnchor: [16, -28],
      shadowSize: [41, 41]
    });

    // Initialize map
    this.map = L.map(this.mapElement.nativeElement, {
      center: [this.latitude(), this.longitude()],
      zoom: 15,
      zoomControl: true,
      attributionControl: true
    });

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);

    // Add draggable marker
    this.marker = L.marker([this.latitude(), this.longitude()], {
      draggable: true,
      autoPan: true
    }).addTo(this.map);

    // Handle marker drag
    this.marker.on('dragend', () => {
      if (this.marker) {
        const position = this.marker.getLatLng();
        this.locationChange.emit({ lat: position.lat, lng: position.lng });
      }
    });

    // Handle map click to move marker
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (this.marker) {
        this.marker.setLatLng(e.latlng);
        this.locationChange.emit({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });
  }

  useCurrentLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locationChange.emit({ lat: this.latitude(), lng: this.longitude() });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        
        this.locationChange.emit({ lat, lng });
        
        if (this.map && this.marker) {
          this.map.setView([lat, lng], 16);
          this.marker.setLatLng([lat, lng]);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }

  onKeyDown(event: KeyboardEvent): void {
    if (!this.marker) return;

    const step = 0.0001; // ~11 meters
    const position = this.marker.getLatLng();
    let newLat = position.lat;
    let newLng = position.lng;

    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        newLat += step;
        break;
      case 'ArrowDown':
        event.preventDefault();
        newLat -= step;
        break;
      case 'ArrowLeft':
        event.preventDefault();
        newLng -= step;
        break;
      case 'ArrowRight':
        event.preventDefault();
        newLng += step;
        break;
      default:
        return;
    }

    this.marker.setLatLng([newLat, newLng]);
    if (this.map) {
      this.map.panTo([newLat, newLng]);
    }
    this.locationChange.emit({ lat: newLat, lng: newLng });
  }

  private formatCoordinates(lat: number, lng: number): string {
    const latHem = lat >= 0 ? 'N' : 'S';
    const lngHem = lng >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(4)}° ${latHem}, ${Math.abs(lng).toFixed(4)}° ${lngHem}`;
  }
}
