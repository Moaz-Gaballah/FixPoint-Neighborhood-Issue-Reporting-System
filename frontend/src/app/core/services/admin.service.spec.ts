import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_ORIGIN } from '../config/api.config';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AdminService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('performs full Problem Types CRUD against /api/admin/problem-types', () => {
    service.listAllProblemTypes().subscribe((items) => {
      expect(items.length).toBe(1);
    });
    const listReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush([
      { id: 1, slug: 'pothole', name: 'Pothole', description: 'Road damage', icon: 'road', isActive: true, createdAt: '2026-11-01T00:00:00Z' }
    ]);

    service
      .createProblemType({
        slug: 'fallen_tree',
        name: 'Fallen tree',
        description: 'Blocking road',
        icon: 'alert-circle',
        isActive: true
      })
      .subscribe((created) => {
        expect(created.slug).toBe('fallen_tree');
      });
    const createReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      slug: 'fallen_tree',
      name: 'Fallen tree',
      description: 'Blocking road',
      icon: 'alert-circle',
      isActive: true
    });
    createReq.flush({
      id: 7,
      slug: 'fallen_tree',
      name: 'Fallen tree',
      description: 'Blocking road',
      icon: 'alert-circle',
      isActive: true,
      createdAt: '2026-11-02T00:00:00Z'
    });

    service.deactivateProblemType(7).subscribe((updated) => {
      expect(updated.isActive).toBe(false);
    });
    const deactivateReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/problem-types/7/deactivate`);
    expect(deactivateReq.request.method).toBe('PATCH');
    deactivateReq.flush({
      id: 7,
      slug: 'fallen_tree',
      name: 'Fallen tree',
      description: 'Blocking road',
      icon: 'alert-circle',
      isActive: false,
      createdAt: '2026-11-02T00:00:00Z'
    });
  });

  it('lists contact submissions with handled filter and marks a submission handled', () => {
    service.listContactSubmissions({ handled: false, page: 0, size: 20 }).subscribe((page) => {
      expect(page.totalElements).toBe(1);
    });
    const listReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/contact?page=0&size=20&handled=false`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      content: [
        {
          id: 5,
          name: 'Salma Ali',
          email: 'salma@example.com',
          subject: 'Broken bin',
          message: 'Please replace the bin on 9th St.',
          handled: false,
          handledAt: null,
          handledByUserId: null,
          createdAt: '2026-11-03T09:00:00Z'
        }
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20
    });

    service.markContactHandled(5).subscribe((res) => {
      expect(res.handled).toBe(true);
    });
    const handleReq = httpMock.expectOne(`${API_ORIGIN}/api/admin/contact/5/handled`);
    expect(handleReq.request.method).toBe('PATCH');
    handleReq.flush({
      id: 5,
      name: 'Salma Ali',
      email: 'salma@example.com',
      subject: 'Broken bin',
      message: 'Please replace the bin on 9th St.',
      handled: true,
      handledAt: '2026-11-03T10:00:00Z',
      handledByUserId: 1,
      createdAt: '2026-11-03T09:00:00Z'
    });
  });

  it('creates a staff account via POST /api/admin/users and surfaces 409 conflict cleanly', () => {
    let errorMsg = '';

    service
      .createStaffAccount({
        fullName: 'Omar Tarek',
        email: 'OMAR@city.gov.eg',
        password: 'StaffPassword123!',
        phone: '',
        governorate: 'Cairo',
        role: 'EMPLOYEE'
      })
      .subscribe({
        error: (err: Error) => {
          errorMsg = err.message;
        }
      });

    const req = httpMock.expectOne(`${API_ORIGIN}/api/admin/users`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      fullName: 'Omar Tarek',
      email: 'omar@city.gov.eg',
      password: 'StaffPassword123!',
      phone: null,
      governorate: 'Cairo',
      role: 'EMPLOYEE'
    });
    req.flush(
      { detail: 'An account with this email already exists.' },
      { status: 409, statusText: 'Conflict' }
    );

    expect(errorMsg).toBe('An account with this email already exists.');
  });
});
