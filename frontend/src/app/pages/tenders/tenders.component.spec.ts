import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppPreferences, AppPreferencesService } from '../../core/services/app-preferences.service';
import { TendersComponent } from './tenders.component';

describe('TendersComponent', () => {
  let httpMock: HttpTestingController;
  let savedPreferences: Record<string, string>;
  let preferencesApi: { load: () => Observable<AppPreferences>; save: jasmine.Spy };

  beforeEach(async () => {
    savedPreferences = {};
    preferencesApi = {
      load: () => of(savedPreferences),
      save: jasmine.createSpy('save').and.callFake((key: string, value: string) => {
        savedPreferences[key] = value;
      })
    };
    await TestBed.configureTestingModule({
      imports: [TendersComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AppPreferencesService, useValue: preferencesApi }
      ]
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([]);
  });

  it('restores the selected tender workspace tab and pipeline view after refresh', () => {
    const reference = 'TND-TEST-002';
    Object.assign(savedPreferences, {
      'tenders.active-tab': 'boq-pricing',
      'tenders.selected-tender': reference,
      'tenders.pipeline-view': 'list',
      'tenders.pipeline-search': 'bridge',
      'tenders.pipeline-sector': 'Construction'
    });

    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const tender = {
      id: 2,
      reference,
      title: 'Test tender',
      clientAuthority: 'Basmat',
      sector: 'Construction',
      status: 'Draft',
      currency: 'SAR',
      tenderValue: 1000,
      bidBond: 50,
      currentStage: 1,
      version: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z'
    };

    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([tender]);
    expect(component.selectedWorkflowTab).toBe('boq-pricing');
    expect(component.selectedWorkflowTender).toBe(reference);
    expect(component.pipelineViewMode).toBe('list');
    expect(component.pipelineSearchQuery).toBe('bridge');
    expect(component.selectedPipelineSector).toBe('Construction');
    component.setWorkflowTab('technical-offer');
    component.setPipelineViewMode('board');
    expect(preferencesApi.save).toHaveBeenCalledWith('tenders.active-tab', 'technical-offer');
    expect(preferencesApi.save).toHaveBeenCalledWith('tenders.pipeline-view', 'board');

    httpMock.expectOne(`${environment.apiUrl}/tenders/${reference}`).flush({
      tender,
      formData: null,
      workflowData: {
        activeStageIndex: 0,
        unlockedStageIndex: 0,
        workflowOutcome: null,
        decisionMatrixSaved: false,
        workflowStages: [],
        decisionCriteria: [],
        boqItems: [],
        technicalOfferSections: [],
        technicalOfferTemplates: [],
        totalCost: 0,
        totalBidValue: 0,
        grossProfit: 0,
        grossProfitPercent: 0,
        vat: 0,
        totalIncludingVat: 0
      },
      documents: []
    });
  });

  it('resets the tender module to its first page', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([]);

    component.selectedWorkflowTab = 'boq-pricing';
    component.pipelineViewMode = 'list';
    component.pipelineSearchQuery = 'bridge';
    component.selectedPipelineSector = 'Construction';
    component.resetToFirstPage();

    expect(component.selectedWorkflowTab).toBe('pipeline');
    expect(component.pipelineViewMode).toBe('board');
    expect(component.pipelineSearchQuery).toBe('');
    expect(component.selectedPipelineSector).toBe('All Sectors');
    fixture.destroy();
  });

  it('loads persisted workflow data and saves calculated BOQ data through the API', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    const reference = 'TND-TEST-001';
    const tender = {
      id: 1,
      reference,
      title: 'Test tender',
      clientAuthority: 'Basmat',
      sector: 'Construction',
      status: 'Draft',
      currency: 'SAR',
      tenderValue: 1000,
      bidBond: 50,
      currentStage: 1,
      version: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z'
    };

    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([tender]);
    httpMock.expectOne(`${environment.apiUrl}/tenders/${reference}`).flush({
      tender,
      formData: null,
      workflowData: null,
      documents: []
    });

    const component = fixture.componentInstance;
    const initializeRequest = httpMock.expectOne(`${environment.apiUrl}/tenders/${reference}/workflow-data`);
    expect(initializeRequest.request.body.boqItems.length).toBeGreaterThan(0);
    initializeRequest.flush(initializeRequest.request.body);

    component.boqItems = [{
      id: '1.01',
      description: 'Concrete',
      specialty: 'Concrete',
      vendor: 'Supplier',
      quantity: 2,
      unit: 'm3',
      unitCost: 15,
      margin: 20,
      risk: 'Low',
      materialCost: 10,
      laborCost: 2,
      equipmentCost: 3
    }];
    component.saveWorkflowDataNow();

    const saveRequest = httpMock.expectOne(`${environment.apiUrl}/tenders/${reference}/workflow-data`);
    expect(saveRequest.request.method).toBe('PUT');
    expect(saveRequest.request.body.totalCost).toBe(30);
    expect(saveRequest.request.body.totalBidValue).toBe(36);
    expect(saveRequest.request.body.vat).toBeCloseTo(5.4, 2);
    expect(saveRequest.request.body.boqItems[0].sellingUnitPrice).toBe(18);
    saveRequest.flush(saveRequest.request.body);
  });

  it('shows the Gemini risk report returned for the tender opened in quick view', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([]);
    const component = fixture.componentInstance;
    const tender = {
      id: 8,
      reference: 'TND-RISK-008',
      title: 'Bridge works',
      clientAuthority: 'City Authority',
      sector: 'Construction',
      status: 'Under Review',
      currency: 'SAR',
      tenderValue: 100000,
      bidBond: 2000,
      currentStage: 1,
      version: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z'
    };
    component.openTenderQuickView(tender);
    httpMock.expectNone(`${environment.apiUrl}/tenders/${tender.reference}/ai/risk-feasibility`);
    httpMock.expectNone(`${environment.apiUrl}/tenders/${tender.reference}/ai/cost-estimate`);
    component.analyzeQuickViewTenderRisk();
    component.analyzeQuickViewTenderRisk();

    const reportRequest = httpMock.expectOne(
      `${environment.apiUrl}/tenders/${tender.reference}/ai/risk-feasibility`
    );
    expect(reportRequest.request.method).toBe('POST');
    expect(component.quickViewIntelligenceMode).toBe('risk');
    httpMock.expectNone(`${environment.apiUrl}/tenders/${tender.reference}/ai/cost-estimate`);
    reportRequest.flush({
      report: 'AI risk report for this tender.',
      sources: [{ title: 'Official project source', url: 'https://example.com/project' }]
    });

    expect(component.quickViewIntelligenceMode).toBe('risk');
    expect(component.quickViewAiReport).toBe('AI risk report for this tender.');
    expect(component.quickViewAiSources).toEqual([
      { title: 'Official project source', url: 'https://example.com/project' }
    ]);
    expect(component.quickViewIntelligenceLoading).toBeFalse();
  });

  it('shows the Gemini cost report returned for a newly created tender', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([]);
    const component = fixture.componentInstance;
    const tender = {
      id: 9,
      reference: 'TND-NEW-009',
      title: 'New tender',
      clientAuthority: 'City Authority',
      sector: 'Construction',
      status: 'Draft',
      currency: 'SAR',
      tenderValue: 100000,
      bidBond: 2000,
      currentStage: 1,
      version: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z'
    };
    component.openTenderQuickView(tender);
    component.estimateQuickViewTenderCost();

    const reportRequest = httpMock.expectOne(
      `${environment.apiUrl}/tenders/${tender.reference}/ai/cost-estimate`
    );
    expect(reportRequest.request.method).toBe('POST');
    reportRequest.flush({
      report: 'AI cost market research.',
      sources: [{ title: 'Published rate data', url: 'https://example.com/rates' }]
    });

    expect(component.quickViewIntelligenceMode).toBe('cost');
    expect(component.quickViewAiReport).toBe('AI cost market research.');
    expect(component.quickViewAiSources[0].url).toBe('https://example.com/rates');
  });

  it('shows backend configuration errors instead of substituting a local report', () => {
    const fixture = TestBed.createComponent(TendersComponent);
    fixture.detectChanges();
    httpMock.expectOne(`${environment.apiUrl}/tenders`).flush([]);
    const component = fixture.componentInstance;
    const tender = {
      id: 10,
      reference: 'TND-NO-AI-010',
      title: 'AI is not configured',
      clientAuthority: 'City Authority',
      sector: 'Construction',
      status: 'Draft',
      currency: 'SAR',
      tenderValue: 100000,
      bidBond: 2000,
      currentStage: 1,
      version: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z'
    };
    component.openTenderQuickView(tender);
    component.analyzeQuickViewTenderRisk();

    httpMock.expectOne(
      `${environment.apiUrl}/tenders/${tender.reference}/ai/risk-feasibility`
    ).flush(
      { message: 'AI reports are not configured. Set GEMINI_API_KEY on the backend.' },
      { status: 503, statusText: 'Service Unavailable' }
    );

    expect(component.quickViewIntelligenceMode).toBeNull();
    expect(component.quickViewAiReport).toBe('');
    expect(component.quickViewIntelligenceError).toContain('GEMINI_API_KEY');
    expect(component.quickViewIntelligenceLoading).toBeFalse();
  });
});
