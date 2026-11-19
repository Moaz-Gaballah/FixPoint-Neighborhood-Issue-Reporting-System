import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthLayoutComponent } from './auth-layout';

describe('AuthLayout', () => {
  let component: AuthLayoutComponent;
  let fixture: ComponentFixture<AuthLayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthLayoutComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AuthLayoutComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the brand street illustration with egyptian_street.jpeg', () => {
    fixture.detectChanges();
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('aside img');
    expect(img).toBeTruthy();
    expect(img?.getAttribute('src')).toBe('/images/egyptian_street.jpeg');
    expect(img?.getAttribute('alt')).toBe('Egyptian neighbourhood street');
  });
});