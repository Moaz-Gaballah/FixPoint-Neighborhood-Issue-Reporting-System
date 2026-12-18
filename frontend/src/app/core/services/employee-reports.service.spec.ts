import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_ORIGIN } from '../config/api.config';
import { EmployeeReportsService } from './employee-reports.service';

describe('EmployeeReportsService', () => {
  let service: EmployeeReportsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(EmployeeReportsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('fetches paginated reports with mine=false and parses X-Total-Count header', () => {
    let resultTotal = -1;
    let firstPhoto: string | null = null;

    service.listReports({ page: 1, size: 20, status: 'in_progress', category: 'pothole' }).subscribe((res) => {
      resultTotal = res.total;
      firstPhoto = res.items[0]?.photoUrls[0] ?? null;
      expect(res.page).toBe(1);
      expect(res.pageSize).toBe(20);
      expect(res.items[0].status).toBe('in_progress');
    });

    const req = httpMock.expectOne(
      `${API_ORIGIN}/api/reports?mine=false&page=1&size=20&category=pothole&status=in_progress`
    );
    expect(req.request.method).toBe('GET');
    req.flush(
      [
        {
          id: '42',
          category: 'pothole',
          title: 'Deep pothole near school',
          description: 'Hazard on main crossing',
          address: 'Tahrir Street',
          latitude: 30.0444,
          longitude: 31.2357,
          visibility: 'public',
          status: 'in_progress',
          createdAt: '2026-11-01T10:00:00Z',
          updatedAt: '2026-11-02T11:00:00Z',
          upvotes: 14,
          photoUrls: ['/api/reports/photos/abc.jpg']
        }
      ],
      {
        headers: {
          'X-Total-Count': '63',
          'X-Page': '1',
          'X-Page-Size': '20'
        }
      }
    );

    expect(resultTotal).toBe(63);
    expect(firstPhoto).toBe(`${API_ORIGIN}/api/reports/photos/abc.jpg`);
  });

  it('sends strictly { status } to PATCH /api/employee/reports/{id}/status', () => {
    let updatedStatus = '';

    service.updateReportStatus('42', 'resolved').subscribe((report) => {
      updatedStatus = report.status;
    });

    const req = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/42/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'resolved' });
    req.flush({
      id: '42',
      category: 'pothole',
      title: 'Deep pothole near school',
      description: 'Fixed',
      address: 'Tahrir Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      status: 'resolved',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-05T11:00:00Z',
      upvotes: 14,
      photoUrls: []
    });

    expect(updatedStatus).toBe('resolved');
  });

  it('trims and sends the internal note with the status update', () => {
    service.updateReportStatus('42', 'resolved', '  Checked repair with crew.  ').subscribe();

    const req = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/42/status`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      status: 'resolved',
      note: 'Checked repair with crew.'
    });
    req.flush({
      id: '42',
      category: 'pothole',
      title: 'Deep pothole near school',
      description: 'Fixed',
      address: 'Tahrir Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      status: 'resolved',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-05T11:00:00Z',
      upvotes: 14,
      photoUrls: []
    });
  });

  it('omits the note when only whitespace is provided', () => {
    service.updateReportStatus('42', 'in_progress', '   ').subscribe();

    const req = httpMock.expectOne(`${API_ORIGIN}/api/employee/reports/42/status`);
    expect(req.request.body).toEqual({ status: 'in_progress' });
    req.flush({
      id: '42',
      category: 'pothole',
      title: 'Deep pothole near school',
      description: 'Fixed',
      address: 'Tahrir Street',
      latitude: 30.0444,
      longitude: 31.2357,
      visibility: 'public',
      status: 'in_progress',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-05T11:00:00Z',
      upvotes: 14,
      photoUrls: []
    });
  });

  it('loads a single report by id via GET /api/reports/{id}', () => {
    let loadedId = '';

    service.getReportById('99').subscribe((report) => {
      loadedId = report.id;
      expect(report.visibility).toBe('private');
    });

    const req = httpMock.expectOne(`${API_ORIGIN}/api/reports/99`);
    expect(req.request.method).toBe('GET');
    req.flush({
      id: '99',
      category: 'water_leak',
      title: 'Pipe burst',
      description: 'Water flooding sidewalk',
      address: 'Giza Square',
      latitude: 30.0131,
      longitude: 31.2089,
      visibility: 'private',
      status: 'received',
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-01T10:00:00Z',
      upvotes: 2,
      photoUrls: []
    });

    expect(loadedId).toBe('99');
  });
});
