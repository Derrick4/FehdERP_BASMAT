import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import html2pdf from 'html2pdf.js';
import * as XLSX from 'xlsx';
import { AiReportsApiService } from '../../core/services/ai-reports-api.service';
import { AppPreferences, AppPreferencesService } from '../../core/services/app-preferences.service';
import { ProfessionalAiReport } from '../../core/models/ai-report.model';
import { AiReportPreviewComponent } from '../../shared/ai-report-preview/ai-report-preview.component';
import { TendersApiService } from '../../core/services/tenders-api.service';
import { TenderDetail, TenderRecord, TenderUpsertRequest } from '../../core/models/tender.model';
import { TenderFormData, TenderWorkflowData } from '../../core/models/tender-workflow.model';

interface PipelineBid {
  stage: 'Drafts' | 'Under Review' | 'Clarification' | 'Submitted' | 'Won Bids' | 'Lost Bids';
  value: number;
}

interface NewTender {
  referenceNumber: string;
  titleAr: string;
  titleEn: string;

  masterClient: string;
  clientAr: string;
  clientEn: string;
  platform: string;

  category: string;
  location: string;
  sector: string;

  scopeDescription: string;

  estimatedValue: number | null;
  currency: string;
  initialBond: number | null;
  rfpDocumentCost: number | null;
  executionDurationMonths: number | null;

  publicationDate: string;
  siteVisitDate: string;
  inquiriesDeadline: string;
  submissionDeadline: string;
  envelopeOpeningDate: string;
  awardDate: string;

  responsibleManager: string;
  winProbability: number | null;
  riskLevel: string;
  initialStatus: 'Draft' | 'Under Review' | 'Clarification' | 'Submitted' | 'Won';
  supervision: string;
}

interface MasterClientOption {
  value: string;
  ar: string;
  en: string;
}

type WorkflowTab =
  | 'pipeline'
  | 'analytics'
  | 'workflow-stages'
  | 'decision-matrix'
  | 'boq-pricing'
  | 'technical-offer';

interface WorkflowStage {
  name: string;
  owner: string;
  description: string;
  criteria: string[];
  checkedCriteria: boolean[];
  completed: boolean;
}

type WorkflowOutcome = 'award' | 'loss';

interface DecisionCriterion {
  name: string;
  category: string;
  weight: number;
  rating: number;
  notes: string;
}

interface BoqItem {
  id: string;
  description: string;
  specialty: string;
  vendor: string;
  quantity: number;
  unit: string;
  unitCost: number;
  margin: number;
  risk: 'Low' | 'Medium' | 'High';
  materialCost?: number;
  laborCost?: number;
  equipmentCost?: number;
}

interface TechnicalOfferSection {
  title: string;
  owner: string;
  progress: number;
  documents: string[];
}

import { DragDropModule, CdkDragDrop, moveItemInArray, transferArrayItem } from '@angular/cdk/drag-drop';

interface TechnicalOfferTemplatePreview {
  name: string;
  draft: string;
  certificates: { name: string; status: string }[];
  saved: boolean;
}

interface AnalyticsTender {
  reference: string;
  title: string;
  client: string;
  sector: string;
  status: 'Draft' | 'Under Review' | 'Clarification' | 'In Progress' | 'Submitted' | 'Won' | 'Lost';
  bond: number;
  value: number;
  days: number;
  quarter: string;
}

@Component({
  selector: 'app-tenders',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    AiReportPreviewComponent
  ],

  templateUrl: './tenders.component.html',
  styleUrl: './tenders.component.scss'
})
export class TendersComponent implements OnInit, OnDestroy {

  private readonly tendersApi = inject(TendersApiService);
  private readonly aiReportsApi = inject(AiReportsApiService);
  private readonly appPreferencesService = inject(AppPreferencesService);
  private readonly router = inject(Router);
  private workflowSaveTimer: ReturnType<typeof setTimeout> | undefined;
  private pipelinePreferenceTimer: ReturnType<typeof setTimeout> | undefined;
  private appPreferences: AppPreferences = {};
  private preferencesLoaded = false;
  private applyingWorkflowData = false;
  private readonly readyWorkflowReferences = new Set<string>();
  private readonly workflowSaveInProgress = new Set<string>();
  private readonly pendingWorkflowSaves = new Map<string, TenderWorkflowData>();
  private readonly failedWorkflowSaves = new Set<string>();
  isLoadingTenders = false;
  tenderApiMessage = '';
  tenderRecords: TenderRecord[] = [];
  allSectors: string[] = ['All Sectors'];
  pipelineSearchQuery = '';
  selectedPipelineSector = 'All Sectors';
  pipelineViewMode: 'board' | 'list' = 'board';
  readonly pipelineStatuses = ['Draft', 'Under Review', 'In Progress', 'Clarification', 'Submitted', 'Won', 'Lost'];
  readonly pipelineBoardStages: PipelineBid['stage'][] = [
    'Drafts',
    'Under Review',
    'Clarification',
    'Submitted',
    'Won Bids'
  ];

  ngOnInit(): void {
    const enteredFromMainMenu = this.router.getCurrentNavigation()?.extras.state?.['mainMenuEntry'] === true;
    this.appPreferencesService.load().subscribe({
      next: preferences => {
        this.appPreferences = preferences;
        this.preferencesLoaded = true;
        if (enteredFromMainMenu) this.resetToFirstPage();
        else this.restoreTenderNavigation(preferences);
        if (this.tenderRecords.length) this.restoreSelectedTender();
      },
      error: () => {
        this.preferencesLoaded = true;
        if (this.tenderRecords.length) this.restoreSelectedTender();
      }
    });
    this.loadTendersFromApi();
  }

  ngOnDestroy(): void {
    if (this.pipelinePreferenceTimer) {
      clearTimeout(this.pipelinePreferenceTimer);
      this.pipelinePreferenceTimer = undefined;
      this.savePipelinePreferences();
    }
    if (this.workflowSaveTimer) {
      clearTimeout(this.workflowSaveTimer);
      this.workflowSaveTimer = undefined;
      this.saveWorkflowDataNow(this.selectedWorkflowTender);
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  confirmPendingWorkflowSave(event: BeforeUnloadEvent): void {
    const reference = this.selectedWorkflowTender;
    if (this.workflowSaveTimer) {
      clearTimeout(this.workflowSaveTimer);
      this.workflowSaveTimer = undefined;
      this.saveWorkflowDataNow(reference);
    }

    if (this.workflowSaveInProgress.size > 0 ||
        this.pendingWorkflowSaves.size > 0 ||
        this.failedWorkflowSaves.size > 0) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  private restoreTenderNavigation(preferences: AppPreferences): void {
    const savedTab = preferences['tenders.active-tab'];
    const workflowTabs = Object.keys(this.workflowTabLabels) as WorkflowTab[];
    if (savedTab && workflowTabs.includes(savedTab as WorkflowTab)) {
      this.selectedWorkflowTab = savedTab as WorkflowTab;
    }

    const savedView = preferences['tenders.pipeline-view'];
    if (savedView === 'board' || savedView === 'list') {
      this.pipelineViewMode = savedView;
    }

    this.pipelineSearchQuery = preferences['tenders.pipeline-search'] ?? '';
    this.selectedPipelineSector = preferences['tenders.pipeline-sector'] ?? 'All Sectors';
    const savedTender = preferences['tenders.selected-tender'];
    if (savedTender) this.selectedWorkflowTender = savedTender;
  }

  readonly riskStatusOptions: NewTender['initialStatus'][] = [
    'Draft',
    'Under Review',
    'Clarification',
    'Submitted',
    'Won'
  ];

  readonly responsibleManagerOptions: string[] = [
    'Eng. Habib Ounis (EVP)',
    'Eng. Tarek Mansour (Sr. Tech Engineer)',
    'Eng. Sara Al-Hassan (QA/QC Manager)',
    'Eng. Abdullah Al-Shammari (HSE Officer)',
    'Eng. Khaled Al-Dossary (Planning Engineer)',
    'Eng. Ahmad Al-Ghamdi (Procurement Manager)'
  ];

  // =========================================================
  // EXISTING PIPELINE
  // =========================================================

  selectedWorkflowTab: WorkflowTab = 'pipeline';

  readonly workflowTabLabels: Record<WorkflowTab, string> = {
    pipeline: 'Tender Pipeline',
    analytics: 'Tender Analytics',
    'workflow-stages': 'Workflow Stages',
    'decision-matrix': 'Decision Matrix',
    'boq-pricing': 'BOQ Pricing Engine',
    'technical-offer': 'Technical Offer Prep'
  };

  readonly workflowTabBadges: Record<WorkflowTab, string> = {
    pipeline: 'Pipeline',
    analytics: 'KPIs',
    'workflow-stages': '21 Stages',
    'decision-matrix': '13 Criteria',
    'boq-pricing': 'BOQ',
    'technical-offer': 'PDF'
  };

  readonly workflowTabSummary: Record<WorkflowTab, string[]> = {
    pipeline: ['Live bid list', 'Stage tracking', 'Client status'],
    analytics: ['KPI overview', 'Performance trends', 'Opportunity forecast'],
    'workflow-stages': ['Stage matrix', 'Approval gates', 'Responsible teams'],
    'decision-matrix': ['Evaluation criteria', 'Weighted scoring', 'Shortlist analysis'],
    'boq-pricing': ['Cost breakdown', 'Estimate logic', 'Pricing comparison'],
    'technical-offer': ['Submission checklist', 'Compliance review', 'Document package']
  };

  readonly workflowStageTemplates: WorkflowStage[] = [
    { name: 'New Opportunity', owner: 'Tender Analyst', description: 'Capture tender notice from Etimad or Aramco and log initial metadata.', criteria: ['Download initial RFP notice', 'Verify commercial registry scope match', 'Confirm final submission deadline'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Initial Review', owner: 'Tenders Manager', description: 'Perform high-level feasibility and operational capacity check.', criteria: ['Check core technical capability', 'Confirm initial bank guarantee availability', 'Review project geographical footprint'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Participation Decision', owner: 'Executive Management', description: 'Complete the decision matrix and approve the participation recommendation.', criteria: ['Fill 13-criteria decision matrix', 'Score above recommendation threshold (60%+)', 'Approve board evaluation summary'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Purchase Document', owner: 'Finance / Purchasing Officer', description: 'Pay RFP fees via Sadad and retrieve official BOQ & specs.', criteria: ['Process and archive Sadad RFP payment receipt', 'Download full CAD drawings and BOQ', 'Confirm official portal registration'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Scope Study', owner: 'Senior Technical Engineer', description: 'Detailed analysis of scope of work, technical specs, and contract terms.', criteria: ['Review full RFP conditions and specs', 'Compile technical queries log if required', 'Identify mandatory certificates & badges'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Site Visit', owner: 'Field Engineer', description: 'Conduct site inspection, soil analysis, and logistics survey.', criteria: ['Attend mandatory site pre-bid conference', 'Obtain signed site visit certificate', 'Assess site access roads & power/water hookups'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Item Inventory (BOQ)', owner: 'Quantity Surveyor', description: 'Verify BOQ quantities, check drawing alignments, and mark critical items.', criteria: ['Cross-check drawing schedules against BOQ', 'Highlight high-volatility items', 'Categorize BOQ items by discipline'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Send Pricing Requests (RFQs)', owner: 'Procurement Specialist', description: 'Issue formal RFQs to approved suppliers and subcontractors.', criteria: ['Issue RFQs to minimum 3 approved vendors per item', 'Set strict vendor quote cutoff date', 'Track vendor responses in ERP portal'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Receive Supplier Offers', owner: 'Bid Commercial Analyst', description: 'Consolidate vendor bids, perform commercial analysis, and pick best offers.', criteria: ['Compare vendor pricing against target estimates', 'Verify technical material compliance', 'Select primary and back-up suppliers'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Cost Preparation', owner: 'Cost Estimating Engineer', description: 'Calculate total direct, indirect, contingency, and logistic costs.', criteria: ['Input labor, equipment, and material baselines', 'Calculate site overheads, transport, & lodging', 'Include safety reserves & volatility risk buffer'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Financial Offer Preparation', owner: 'Financial Director', description: 'Apply profit margins, VAT calculations, and final unit selling prices.', criteria: ['Apply item-level target profit margins', 'Calculate 15% VAT breakdown', 'Verify zero unjustified negative margin items'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Technical Offer Preparation', owner: 'Technical & Planning Team', description: 'Draft method statements, QA/QC plan, HSE plan, and CPM project schedule.', criteria: ['Attach project organization chart & key CVs', 'Generate baseline Primavera/Gantt timeline', 'Draft QA/QC & HSE safety management plans'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Technical Review', owner: 'Technical Peer Reviewer', description: 'Rigorous peer review of technical proposal against RFP criteria.', criteria: ['Check 100% technical doc checklist', 'Validate project schedule feasibility', 'Ensure full SASO & SBC building code compliance'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Financial Review', owner: 'CFO / Financial Controller', description: 'Audit financial numbers, bank guarantee terms, and overall margins.', criteria: ['Audit all BOQ formulas and totals', 'Confirm valid bank guarantee letter attached', 'Review cash flow projection & working capital'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Risk Analysis', owner: 'Risk & Compliance Officer', description: 'Evaluate legal, operational, and supply-chain risks with mitigation plans.', criteria: ['Compile contract risk log & delay penalties', 'Evaluate payment terms & cash flow stress', 'Establish price fluctuation mitigation policy'], checkedCriteria: [false, false, false], completed: false },
    { name: 'General Manager Approval', owner: 'General Manager / CEO', description: 'Final executive presentation and sign-off by General Manager.', criteria: ['Review executive summary & risk matrix', 'Approve final bid price & profit margins', 'Sign official proposal letter & apply company seal'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Submit Offer', owner: 'E-Portal Submission Officer', description: 'Upload financial & technical proposals to Etimad/Aramco portal before cutoff.', criteria: ['Upload separate technical & financial files', 'Attach certified bank guarantee copy', 'Download & archive official portal receipt'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Await Result', owner: 'Tender Tracking Specialist', description: 'Monitor envelope opening session & respond to clarification queries.', criteria: ['Attend envelope opening session online', 'Log competitor pricing & ranking', 'Respond to client clarification requests on time'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Award (Won)', owner: 'Executive Board / Operations', description: 'Receive official award letter and transfer tender to active projects.', criteria: ['Receive official letter of award', 'Issue 5% performance bank guarantee', 'Execute formal contract & sign site turnover'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Loss', owner: 'Tenders Manager', description: 'Unsuccessful bid; release bank guarantee & conduct post-mortem analysis.', criteria: ['Retrieve original bank guarantee letter', 'Document loss reasons (price vs technical score)', 'Update competitor pricing database'], checkedCriteria: [false, false, false], completed: false },
    { name: 'Cancellation / Apology', owner: 'Contracts & Relations Manager', description: 'Tender cancelled by client or formal apology letter submitted.', criteria: ['Issue formal regret letter if applicable', 'Archive tender files & close workflow', 'Claim RFP fee refund if cancelled by client'], checkedCriteria: [false, false, false], completed: false }
  ];

  activeWorkflowStageIndex = 0;
  unlockedWorkflowStageIndex = 0;
  stageNavigationNotice = '';
  selectedWorkflowTender = 'TND-2025-011';
  private readonly workflowStagesByTender = new Map<string, WorkflowStage[]>();
  private readonly workflowStageIndexesByTender = new Map<string, { active: number; unlocked: number }>();
  private readonly workflowOutcomesByTender = new Map<string, WorkflowOutcome>();
  readonly awaitResultStageIndex = 17;
  readonly awardOutcomeStageIndex = 18;
  readonly lossOutcomeStageIndex = 19;

  workflowTenders: { reference: string; title: string; value: string }[] = [
    { reference: 'TND-2025-011', title: 'IT Infrastructure Tender', value: '500,000 SAR' },
    { reference: 'TND-2026-005', title: 'Al-Khobar Waterfront Boardwalk & Pier Construction', value: '18,500,000 SAR' },
    { reference: 'TND-2025-013', title: 'Road Maintenance', value: '800,000 SAR' }
  ];

  readonly decisionCategories = [
    'All 13 Criteria',
    'Technical',
    'Financial',
    'Operational',
    'Supply Chain',
    'Planning',
    'Market',
    'Risk',
    'Profitability',
    'Strategic'
  ];

  selectedDecisionCategory = 'All 13 Criteria';
  decisionMatrixSaved = false;

  readonly decisionCriteria: DecisionCriterion[] = [
    { name: 'Company Experience', category: 'Technical', weight: 10, rating: 5, notes: 'Executed over 12 similar projects for RCRC and Housing Ministry' },
    { name: 'Technical Capability', category: 'Technical', weight: 10, rating: 4, notes: 'Grade 1 classification available with accredited engineering team' },
    { name: 'Financial Capacity', category: 'Financial', weight: 10, rating: 4, notes: 'Active credit lines with Al-Rajhi Bank up to 50M SAR' },
    { name: 'Workforce Availability', category: 'Operational', weight: 8, rating: 4, notes: '120 site techs and steel fixers available in Platinum Saudization' },
    { name: 'Supplier Availability', category: 'Supply Chain', weight: 8, rating: 5, notes: 'Direct supply contracts with Basmat Al-Mamar Ready-Mix plant' },
    { name: 'Project Duration', category: 'Planning', weight: 7, rating: 3, notes: '24 months - tight timeline requiring additional shifts' },
    { name: 'Competitor Strength', category: 'Market', weight: 7, rating: 3, notes: 'Competition with 3 major firms - balanced opportunity' },
    { name: 'Payment Terms', category: 'Financial', weight: 8, rating: 4, notes: 'Regular monthly payment certificates via Etimad platform' },
    { name: 'Guarantee Requirements', category: 'Financial', weight: 7, rating: 4, notes: '2% initial and 5% final bank guarantees fully pre-approved' },
    { name: 'Risks Assessment', category: 'Risk', weight: 8, rating: 3, notes: 'Moderate risk regarding international steel rebar price fluctuations' },
    { name: 'Expected Profit Margin', category: 'Profitability', weight: 9, rating: 5, notes: 'Target gross margin of 28% with optimization potential' },
    { name: 'Required Liquidity', category: 'Financial', weight: 8, rating: 4, notes: '10% advance payment required for initial mobilization line' },
    { name: 'Win Opportunity', category: 'Strategic', weight: 8, rating: 4, notes: 'High win probability due to internal concrete plant integration' }
  ];

  private readonly defaultDecisionCriteria: DecisionCriterion[] = structuredClone(this.decisionCriteria);

  readonly benchmarkTenders = [
    { reference: 'TND-2025-012', title: 'Hospital Construction', client: 'وزارة الصحة', score: 82, value: '2.5M SAR', outcome: '' },
    { reference: 'TND-2025-045', title: 'Riyadh Metro Line', client: 'الهيئة الملكية', score: 88, value: '15.0M SAR', outcome: 'Won' },
    { reference: 'TND-2025-013', title: 'Road Maintenance', client: 'وزارة النقل', score: 68, value: '800K SAR', outcome: '' }
  ];

  get filteredDecisionCriteria(): DecisionCriterion[] {
    return this.selectedDecisionCategory === 'All 13 Criteria'
      ? this.decisionCriteria
      : this.decisionCriteria.filter(
        criterion => criterion.category === this.selectedDecisionCategory
      );
  }

  get decisionMatrixScore(): number {
    const weightedScore = this.decisionCriteria.reduce(
      (total, criterion) => total + criterion.weight * criterion.rating,
      0
    );
    return Math.min(100, Math.round(weightedScore / 5));
  }

  setDecisionRating(criterion: DecisionCriterion, rating: number): void {
    criterion.rating = rating;
    this.decisionMatrixSaved = false;
    this.scheduleWorkflowSave();
  }

  updateDecisionNotes(criterion: DecisionCriterion, notes: string): void {
    criterion.notes = notes;
    this.decisionMatrixSaved = false;
    this.scheduleWorkflowSave();
  }

  saveDecisionMatrix(): void {
    this.decisionMatrixSaved = true;
    this.saveWorkflowDataNow();
  }

  readonly analyticsSectors = ['All Sectors', 'Infrastructure', 'Construction', 'Manufacturing'];
  readonly analyticsPeriods = ['All Time', 'Last 12 Months', 'Last 90 Days', 'This Quarter'];
  readonly analyticsViews = [
    'Win Rates & Status Breakdown',
    'Financial Portfolio & Value',
    'Lifecycle Velocity & Timeline',
    'Sector Performance'
  ];
  selectedAnalyticsSector = 'All Sectors';
  selectedAnalyticsPeriod = 'All Time';
  selectedAnalyticsView = this.analyticsViews[0];
  hoveredAnalyticsSector: string | null = null;
  selectedAnalyticsChartSector: string | null = null;
  hoveredAnalyticsVelocity: string | null = null;
  hoveredAnalyticsQuarterIndex: number | null = null;

  analyticsTenders: AnalyticsTender[] = [];

  readonly analyticsStatusOrder: AnalyticsTender['status'][] = [
    'Clarification', 'Draft', 'In Progress', 'Lost', 'Submitted', 'Under Review', 'Won'
  ];
  readonly analyticsValueStatusOrder: AnalyticsTender['status'][] = [
    'Draft', 'Under Review', 'Clarification', 'In Progress', 'Submitted', 'Won', 'Lost'
  ];
  hoveredAnalyticsDonutStatus: AnalyticsTender['status'] | null = null;
  hoveredAnalyticsValueStatus: AnalyticsTender['status'] | null = null;

  readonly analyticsStatusColors: Record<AnalyticsTender['status'], string> = {
    Draft: '#64748b',
    'Under Review': '#f59e0b',
    Clarification: '#8b5cf6',
    'In Progress': '#3b82f6',
    Submitted: '#06b6d4',
    Won: '#10b981',
    Lost: '#f43f5e'
  };

  get analyticsQuarterlyGrowth() {
    const baseline = [
      { quarter: 'Q1 2025', submitted: 30, submittedBids: 3, won: 2, wonBids: 0 },
      { quarter: 'Q2 2025', submitted: 45, submittedBids: 6, won: 18.4, wonBids: 2 },
      { quarter: 'Q3 2025', submitted: 60, submittedBids: 5, won: 25, wonBids: 1 },
      { quarter: 'Q4 2025', submitted: 80, submittedBids: 6, won: 35, wonBids: 1 },
      { quarter: 'Q1 2026', submitted: 130, submittedBids: 8, won: 85, wonBids: 2 },
      { quarter: 'Q2 2026', submitted: 210, submittedBids: 12, won: 125, wonBids: 3 }
    ];

    const quarters = new Map<string, { quarter: string, submitted: number, submittedBids: number, won: number, wonBids: number }>();
    
    // Seed with baseline
    baseline.forEach(b => quarters.set(b.quarter, { ...b }));

    this.analyticsTenders.forEach(tender => {
      const q = tender.quarter;
      if (!quarters.has(q)) {
        quarters.set(q, { quarter: q, submitted: 0, submittedBids: 0, won: 0, wonBids: 0 });
      }
      const data = quarters.get(q)!;
      data.submitted += tender.value / 1_000_000;
      data.submittedBids += 1;
      if (tender.status === 'Won') {
        data.won += tender.value / 1_000_000;
        data.wonBids += 1;
      }
    });

    return Array.from(quarters.values())
      .sort((a, b) => {
        const [aq, ay] = a.quarter.split(' ');
        const [bq, by] = b.quarter.split(' ');
        if (ay !== by) return ay.localeCompare(by);
        return aq.localeCompare(bq);
      });
  }

  get analyticsQuarterlyMaxScale(): number {
    const data = this.analyticsQuarterlyGrowth;
    if (!data.length) return 220;
    
    const maxVal = Math.max(...data.map(q => Math.max(q.submitted, q.won)));
    // Round up to nearest 50 or 100 for a clean axis
    return Math.max(220, Math.ceil(maxVal / 50) * 50);
  }

  readonly analyticsStageVelocity = [
    { label: 'S1-S3', name: 'Discovery & Decision Matrix', actual: 3.5, target: 4 },
    { label: 'S4-S6', name: 'Document Purchase & Site Review', actual: 2.8, target: 3 },
    { label: 'S7-S10', name: 'BOQ & Supplier Pricing', actual: 7.2, target: 8 },
    { label: 'S11-S14', name: 'Offer Preparation & Review', actual: 9.4, target: 10 },
    { label: 'S15-S17', name: 'Risk, Approval & Submission', actual: 4.1, target: 5 },
    { label: 'S18-S20', name: 'Result & Award Decision', actual: 18.5, target: 15 }
  ];

  get hoveredAnalyticsVelocityDetails() {
    return this.analyticsStageVelocity.find(stage => stage.label === this.hoveredAnalyticsVelocity);
  }

  get hoveredAnalyticsQuarterDetails() {
    return this.analyticsQuarterlyGrowth[this.hoveredAnalyticsQuarterIndex ?? 0] ?? this.analyticsQuarterlyGrowth[0];
  }

  get hoveredAnalyticsQuarterTooltipTop(): number {
    const quarter = this.hoveredAnalyticsQuarterDetails;
    if (!quarter) {
      return 50;
    }
    const peak = Math.max(quarter.submitted, quarter.won);
    return Math.max(12, Math.min(62, (1 - peak / this.analyticsQuarterlyMaxScale) * 80));
  }

  get hoveredAnalyticsQuarterTooltipLeft(): number {
    return 16 + (this.hoveredAnalyticsQuarterIndex ?? 0) * 14;
  }

  getVelocityEfficiency(actual: number, target: number): number {
    return target ? Math.round(actual / target * 100) : 0;
  }

  get filteredAnalyticsTenders(): AnalyticsTender[] {
    let tenders = this.analyticsTenders;
    if (this.selectedAnalyticsSector !== 'All Sectors') {
      tenders = tenders.filter(tender => tender.sector === this.selectedAnalyticsSector);
    }
    if (this.selectedAnalyticsPeriod === 'Last 12 Months') {
      tenders = tenders.filter(tender => tender.quarter >= 'Q3 2025');
    } else if (this.selectedAnalyticsPeriod === 'Last 90 Days') {
      tenders = tenders.filter(tender => tender.quarter === 'Q2 2026');
    } else if (this.selectedAnalyticsPeriod === 'This Quarter') {
      tenders = tenders.filter(tender => tender.quarter === 'Q2 2026');
    }
    return tenders;
  }

  get analyticsClosedTenders(): AnalyticsTender[] {
    return this.filteredAnalyticsTenders.filter(tender => tender.status === 'Won' || tender.status === 'Lost');
  }

  get analyticsWinRate(): number {
    const closed = this.analyticsClosedTenders;
    const realWon = closed.filter(tender => tender.status === 'Won').length;
    const realLost = closed.filter(tender => tender.status === 'Lost').length;
    
    // Baseline: 8 Won, 4 Lost (approx 67% win rate)
    const totalWon = 8 + realWon;
    const totalLost = 4 + realLost;
    
    return Math.round((totalWon / (totalWon + totalLost)) * 100);
  }

  get analyticsWonCount(): number {
    // Baseline 8 + real
    return 8 + this.analyticsClosedTenders.filter(tender => tender.status === 'Won').length;
  }

  get analyticsLostCount(): number {
    // Baseline 4 + real
    return 4 + this.analyticsClosedTenders.filter(tender => tender.status === 'Lost').length;
  }

  get analyticsActiveTenders(): AnalyticsTender[] {
    return this.filteredAnalyticsTenders.filter(tender =>
      !['Won', 'Lost'].includes(tender.status)
    );
  }

  get analyticsActivePipelineValue(): number {
    const realValue = this.analyticsActiveTenders.reduce((total, tender) => total + tender.value, 0);
    // Baseline alive (139.3M)
    return 139300000 + realValue;
  }

  get analyticsWonValue(): number {
    const realValue = this.filteredAnalyticsTenders
      .filter(tender => tender.status === 'Won')
      .reduce((total, tender) => total + tender.value, 0);
    // Baseline alive: 186.2M
    return 186200000 + realValue;
  }

  get analyticsActiveBankBonds(): number {
    const realValue = this.analyticsActiveTenders.reduce((total, tender) => total + tender.bond, 0);
    // Baseline 7.8M
    return 7800000 + realValue;
  }

  get analyticsAverageLifecycle(): number {
    const tenders = this.filteredAnalyticsTenders;
    const realTotalDays = tenders.reduce((total, tender) => total + tender.days, 0);
    const realCount = tenders.length;
    
    // Baseline: 26 days average over 12 historical bids
    return Math.round((312 + realTotalDays) / (12 + realCount));
  }

  get analyticsStatusCounts(): { status: AnalyticsTender['status']; count: number; value: number }[] {
    return this.analyticsStatusOrder.map(status => {
      const tenders = this.filteredAnalyticsTenders.filter(tender => tender.status === status);
      return {
        status,
        count: tenders.length,
        value: tenders.reduce((total, tender) => total + tender.value, 0)
      };
    });
  }

  get analyticsStatusDonut(): string {
    const total = this.analyticsStatusCounts.reduce((sum, item) => sum + item.count, 0) || 1;
    const colors = ['#64748b', '#f59e0b', '#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f43f5e'];
    let stop = 0;
    const segments = this.analyticsStatusCounts.map((item, index) => {
      const start = stop;
      stop += item.count / total * 100;
      return `${colors[index]} ${start}% ${stop}%`;
    });
    return `conic-gradient(${segments.join(', ')})`;
  }

  get analyticsStatusTotalBids(): number {
    return this.analyticsStatusCounts.reduce((total, item) => total + item.count, 0);
  }

  get analyticsMaxStatusValue(): number {
    return Math.max(...this.analyticsValueStatusCounts.map(item => item.value), 1);
  }

  get analyticsValueStatusCounts(): { status: AnalyticsTender['status']; count: number; value: number }[] {
    return this.analyticsValueStatusOrder.map(status => {
      const tenders = this.filteredAnalyticsTenders.filter(tender => tender.status === status);
      return {
        status,
        count: tenders.length,
        value: tenders.reduce((total, tender) => total + tender.value, 0)
      };
    });
  }

  get hoveredAnalyticsDonutDetails(): { status: AnalyticsTender['status']; count: number; value: number } | undefined {
    return this.analyticsStatusCounts.find(item => item.status === this.hoveredAnalyticsDonutStatus);
  }

  getAnalyticsDonutPath(index: number): string {
    const countItems = this.analyticsStatusCounts;
    const total = this.analyticsStatusTotalBids || 1;
    const item = countItems[index];
    if (!item || item.count === 0) {
      return '';
    }

    const startAngle = -90 + countItems.slice(0, index).reduce((sum, entry) => sum + entry.count, 0) / total * 360;
    const endAngle = startAngle + item.count / total * 360;
    const point = (angle: number, radius: number): [number, number] => {
      const radians = angle * Math.PI / 180;
      return [100 + Math.cos(radians) * radius, 100 + Math.sin(radians) * radius];
    };
    const [outerStartX, outerStartY] = point(startAngle, 78);
    const [outerEndX, outerEndY] = point(endAngle, 78);
    const [innerEndX, innerEndY] = point(endAngle, 51);
    const [innerStartX, innerStartY] = point(startAngle, 51);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;

    return `M ${outerStartX} ${outerStartY} A 78 78 0 ${largeArc} 1 ${outerEndX} ${outerEndY} L ${innerEndX} ${innerEndY} A 51 51 0 ${largeArc} 0 ${innerStartX} ${innerStartY} Z`;
  }

  get analyticsLeaderboard(): AnalyticsTender[] {
    return [...this.filteredAnalyticsTenders]
      .sort((left, right) => right.value - left.value)
      .slice(0, 7);
  }

  get analyticsAverageTenderSize(): number {
    const tenders = this.filteredAnalyticsTenders;
    const realTotalValue = tenders.reduce((total, tender) => total + tender.value, 0);
    const realCount = tenders.length;
    
    // Baseline: 32.5M average over 12 historical bids (Total 390M)
    return (390000000 + realTotalValue) / (12 + realCount);
  }

  get analyticsQuarterlySubmittedPoints(): string {
    return this.analyticsQuarterlyGrowth.map((quarter, index) =>
      `${50 + index * 100},${190 - quarter.submitted / this.analyticsQuarterlyMaxScale * 160}`
    ).join(' ');
  }

  get analyticsQuarterlyWonPoints(): string {
    return this.analyticsQuarterlyGrowth.map((quarter, index) =>
      `${50 + index * 100},${190 - quarter.won / this.analyticsQuarterlyMaxScale * 160}`
    ).join(' ');
  }

  getQuarterlyGrowthLine(series: 'submitted' | 'won'): string {
    const points = this.analyticsQuarterlyGrowth.map((quarter, index) => ({
      x: 50 + index * 100,
      y: 190 - quarter[series] / this.analyticsQuarterlyMaxScale * 160
    }));
    if (!points.length) {
      return '';
    }

    return points.reduce((path, point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`;
      }
      const previous = points[index - 1];
      const midpoint = (previous.x + point.x) / 2;
      return `${path} C ${midpoint} ${previous.y}, ${midpoint} ${point.y}, ${point.x} ${point.y}`;
    }, '');
  }

  getQuarterlyGrowthArea(series: 'submitted' | 'won'): string {
    const line = this.getQuarterlyGrowthLine(series);
    const lastX = 50 + (this.analyticsQuarterlyGrowth.length - 1) * 100;
    return line ? `${line} L ${lastX} 190 L 50 190 Z` : '';
  }

  get analyticsSectorStats(): { sector: string; total: number; won: number; lost: number; bids: number; winRate: number }[] {
    const baseline = [
      { sector: 'Infrastructure', total: 190600000, won: 1, lost: 2, bids: 5, winRate: 33 },
      { sector: 'Construction', total: 82200000, won: 2, lost: 0, bids: 5, winRate: 100 },
      { sector: 'Manufacturing', total: 117000000, won: 0, lost: 0, bids: 2, winRate: 0 }
    ];

    return this.analyticsSectors.slice(1).map(sector => {
      const tenders = this.filteredAnalyticsTenders.filter(tender => tender.sector === sector);
      const base = baseline.find(b => b.sector === sector) || { total: 0, won: 0, lost: 0, bids: 0 };
      
      const won = tenders.filter(tender => tender.status === 'Won').length;
      const lost = tenders.filter(tender => tender.status === 'Lost').length;
      
      const totalWon = base.won + won;
      const totalLost = base.lost + lost;

      return {
        sector,
        total: base.total + tenders.reduce((total, tender) => total + tender.value, 0),
        won: totalWon,
        lost: totalLost,
        bids: base.bids + tenders.length,
        winRate: totalWon + totalLost ? Math.round(totalWon / (totalWon + totalLost) * 100) : 0
      };
    });
  }

  get hoveredAnalyticsSectorStats(): { sector: string; total: number; won: number; lost: number; bids: number; winRate: number } | undefined {
    const activeSector = this.hoveredAnalyticsSector ?? this.selectedAnalyticsChartSector;
    return this.analyticsSectorStats.find(sector => sector.sector === activeSector);
  }

  selectAnalyticsChartSector(sector: string): void {
    this.selectedAnalyticsChartSector = this.selectedAnalyticsChartSector === sector ? null : sector;
  }

  exportAnalyticsData(): void {
    const csvRows = [
      ['Reference', 'Tender Title', 'Client', 'Sector', 'Status', 'Bid Bond (SAR)', 'Tender Value (SAR)', 'Lifecycle Days'],
      ...this.filteredAnalyticsTenders.map(tender => [tender.reference, tender.title, tender.client, tender.sector, tender.status, tender.bond, tender.value, tender.days])
    ];
    const csv = csvRows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    this.downloadTechnicalOfferFile(csv, 'tender-analytics.csv', 'text/csv');
  }

  scrollToAnalyticsSection(sectionId: string, view: string): void {
    this.selectedAnalyticsView = view;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  readonly boqSpecialties = [
    'All Items',
    'Ready-Mix Concrete',
    'Steel Rebar',
    'Earthworks',
    'Precast Concrete'
  ];

  selectedBoqSpecialty = 'All Items';
  boqItems: BoqItem[] = [
    { id: '1.01', description: 'Supply & pour sulphate-resistant concrete C50 for footings & columns', specialty: 'Ready-Mix Concrete', vendor: 'Saudi ReadyMix Co.', quantity: 12000, unit: 'm³', unitCost: 355, margin: 25, risk: 'Low' },
    { id: '1.02', description: 'High-tensile steel rebar (12mm-32mm) cutting, bending & placement', specialty: 'Steel Rebar', vendor: 'SABIC Steel', quantity: 1800, unit: 'Ton', unitCost: 3670, margin: 20, risk: 'High' },
    { id: '2.01', description: 'Rock excavation, backfilling & shoring works with heavy breakers', specialty: 'Earthworks', vendor: 'Gulf Drilling & Foundation', quantity: 45000, unit: 'm³', unitCost: 80, margin: 18, risk: 'Medium' },
    { id: '3.01', description: 'Manufacture & supply precast concrete hollow-core slabs', specialty: 'Precast Concrete', vendor: 'Basmat Al-Mamar Precast', quantity: 25000, unit: 'm²', unitCost: 193, margin: 30, risk: 'Low' }
  ];

  private readonly defaultBoqItems: BoqItem[] = structuredClone(this.boqItems);

  readonly boqUnitArabicLabels: Record<string, string> = {
    '1.01': '(مواد: 220 | عمالة: 40 | معدات: 95)',
    '1.02': '(مواد: 2800 | عمالة: 350 | معدات: 520)',
    '2.01': '(مواد: 0 | عمالة: 12 | معدات: 68)',
    '3.01': '(مواد: 110 | عمالة: 25 | معدات: 58)'
  };

  boqEditingOriginalId: string | null = null;
  nextBoqItemNumber = 5;
  boqImportNotice = '';
  showBoqProposalPreview = false;
  boqProposalError = '';
  boqItemModalOpen = false;
  boqItemModalMode: 'add' | 'edit' = 'add';
  boqPdfExportError = '';
  boqPdfExporting = false;
  boqItemForm = this.createBoqItemForm();
  readonly boqProposalDate = new Date();
  get boqProposalReference(): string {
    return `PROP-${this.boqProposalDate.getFullYear()}-488`;
  }
  readonly boqItemUnits = [
    { value: 'm³', label: 'Cubic Meter (m³)' },
    { value: 'm²', label: 'Square Meter (m²)' },
    { value: 'm', label: 'Linear Meter (m)' },
    { value: 'Ton', label: 'Ton' },
    { value: 'Unit', label: 'Unit' }
  ];
  readonly boqVendors = [
    'National Glazing Contractors',
    'Saudi ReadyMix Co.',
    'SABIC Steel',
    'Gulf Drilling & Foundation',
    'Basmat Al-Mamar Precast'
  ];

  private createBoqItemForm(): {
    id: string;
    unit: string;
    quantity: number;
    description: string;
    specialty: string;
    vendor: string;
    materialCost: number;
    laborCost: number;
    equipmentCost: number;
    profitPercent: number;
  } {
    return {
      id: `${this.nextBoqItemNumber}.01`,
      unit: 'm³',
      quantity: 500,
      description: 'توريد وتركيب قواطع زجاجية مقاومة للحريق بسماكة 12 مم',
      specialty: 'Ready-Mix Concrete',
      vendor: 'National Glazing Contractors',
      materialCost: 450,
      laborCost: 80,
      equipmentCost: 30,
      profitPercent: 20
    };
  }

  get filteredBoqItems(): BoqItem[] {
    return this.selectedBoqSpecialty === 'All Items'
      ? this.boqItems
      : this.boqItems.filter(item => item.specialty === this.selectedBoqSpecialty);
  }

  get boqTotalCost(): number {
    return this.boqItems.reduce((total, item) => total + item.quantity * item.unitCost, 0);
  }

  get boqTotalBidValue(): number {
    return this.boqItems.reduce(
      (total, item) => total + item.quantity * item.unitCost * (1 + item.margin / 100),
      0
    );
  }

  get boqGrossProfit(): number {
    return this.boqTotalBidValue - this.boqTotalCost;
  }

  get boqGrossProfitPercent(): number {
    return this.boqTotalCost ? (this.boqGrossProfit / this.boqTotalCost) * 100 : 0;
  }

  get boqVat(): number {
    return this.boqTotalBidValue * 0.15;
  }

  get boqHighRiskCount(): number {
    return this.boqItems.filter(item => item.risk === 'High').length;
  }

  get boqNegativeMarginCount(): number {
    return this.boqItems.filter(item => item.margin < 0).length;
  }

  getBoqSellingUnit(item: BoqItem): number {
    return item.unitCost * (1 + item.margin / 100);
  }

  getBoqLineTotal(item: BoqItem): number {
    return this.getBoqSellingUnit(item) * item.quantity;
  }

  getBoqProposalDescription(item: BoqItem): string {
    const descriptions: Record<string, string> = {
      '1.01': 'توريد وصب خرسانة مقاومة للكبريتات C50 للقواعد والأعمدة',
      '1.02': 'حديد تسليح عالي المقاومة أقطار (12 مم - 32 مم) شامل التقطيع والتركيب',
      '2.01': 'أعمال الحفر والردم وتدعيم الجوانب في التربة الصخرية والهدم الميكانيكي',
      '3.01': 'تصنيع وتوريد البلاطات الخرسانية مسبقة الصنع (Precast Slabs)'
    };
    return descriptions[item.id] ?? item.description;
  }

  getBoqProposalUnit(item: BoqItem): string {
    const units: Record<string, string> = {
      'm³': 'متر مكعب',
      'm²': 'متر مربع',
      'm': 'متر طولي',
      'Ton': 'طن',
      'Unit': 'وحدة'
    };
    return units[item.unit] ?? item.unit;
  }

  addBoqItem(): void {
    while (this.boqItems.some(item => item.id === `${this.nextBoqItemNumber}.01`)) {
      this.nextBoqItemNumber += 1;
    }
    this.boqItemModalMode = 'add';
    this.boqEditingOriginalId = null;
    this.boqItemForm = this.createBoqItemForm();
    this.boqItemModalOpen = true;
  }

  editBoqItem(item: BoqItem): void {
    const breakdown = this.getBoqCostBreakdown(item);
    this.boqItemModalMode = 'edit';
    this.boqEditingOriginalId = item.id;
    this.boqItemForm = {
      id: item.id,
      unit: item.unit,
      quantity: item.quantity,
      description: item.description,
      specialty: item.specialty,
      vendor: item.vendor,
      materialCost: breakdown.material,
      laborCost: breakdown.labor,
      equipmentCost: breakdown.equipment,
      profitPercent: item.margin
    };
    this.boqProposalError = '';
    this.boqItemModalOpen = true;
  }

  private getBoqCostBreakdown(item: BoqItem): { material: number; labor: number; equipment: number } {
    if (item.materialCost !== undefined &&
        item.laborCost !== undefined &&
        item.equipmentCost !== undefined) {
      return {
        material: item.materialCost,
        labor: item.laborCost,
        equipment: item.equipmentCost
      };
    }
    const defaults: Record<string, [number, number, number]> = {
      '1.01': [220, 40, 95],
      '1.02': [2800, 350, 520],
      '2.01': [0, 12, 68],
      '3.01': [110, 25, 58]
    };
    const [material, labor, equipment] = defaults[item.id] ?? [item.unitCost, 0, 0];
    return { material, labor, equipment };
  }

  getBoqCostBreakdownLabel(item: BoqItem): string {
    if (item.materialCost !== undefined &&
        item.laborCost !== undefined &&
        item.equipmentCost !== undefined) {
      return `(مواد: ${item.materialCost} | عمالة: ${item.laborCost} | معدات: ${item.equipmentCost})`;
    }
    return this.boqUnitArabicLabels[item.id] ?? '';
  }

  closeBoqItemModal(): void {
    this.boqItemModalOpen = false;
    this.boqEditingOriginalId = null;
    this.boqProposalError = '';
  }

  saveBoqItem(): void {
    const form = this.boqItemForm;
    const quantity = Number(form.quantity);
    const materialCost = Number(form.materialCost);
    const laborCost = Number(form.laborCost);
    const equipmentCost = Number(form.equipmentCost);
    const profitPercent = Number(form.profitPercent);
    const directCost = materialCost + laborCost + equipmentCost;
    if (!form.id.trim() || !form.unit || !form.description.trim() ||
        !form.specialty || !form.vendor ||
        !Number.isFinite(quantity) || quantity <= 0 ||
        ![materialCost, laborCost, equipmentCost].every(
          value => Number.isFinite(value) && value >= 0
        ) || !Number.isFinite(directCost) || directCost <= 0 ||
        !Number.isFinite(profitPercent) || profitPercent < 0 || profitPercent > 500) {
      this.boqProposalError = 'Complete all item fields and enter a positive quantity and valid direct cost components.';
      return;
    }
    if (this.boqItems.some(item => item.id === form.id.trim() && item.id !== this.boqEditingOriginalId)) {
      this.boqProposalError = 'That item number already exists. Choose a unique item number.';
      return;
    }

    if (this.boqItemModalMode === 'edit') {
      this.boqItems = this.boqItems.map(item => item.id === this.boqEditingOriginalId
        ? {
            ...item,
            id: form.id.trim(),
            description: form.description.trim(),
            specialty: form.specialty,
            vendor: form.vendor,
            quantity,
            unit: form.unit,
            unitCost: directCost,
            margin: profitPercent,
            materialCost,
            laborCost,
            equipmentCost
          }
        : item);
    } else {
      const item: BoqItem = {
        id: form.id.trim(),
        description: form.description.trim(),
        specialty: form.specialty,
        vendor: form.vendor,
        quantity,
        unit: form.unit,
        unitCost: directCost,
        margin: profitPercent,
        risk: 'Low',
        materialCost,
        laborCost,
        equipmentCost
      };
      this.boqItems = [...this.boqItems, item];
      this.nextBoqItemNumber += 1;
    }
    this.selectedBoqSpecialty = 'All Items';
    this.scheduleWorkflowSave();
    this.closeBoqItemModal();
  }

  removeBoqItem(item: BoqItem): void {
    this.boqItems = this.boqItems.filter(existingItem => existingItem !== item);
    this.scheduleWorkflowSave();
  }

  onBoqFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
        const importedItems = rows.map((row, index) => this.mapBoqImportRow(row, index));
        this.boqItems = importedItems.filter(item => item.description.trim().length > 0);
        this.selectedBoqSpecialty = 'All Items';
        this.boqImportNotice = `Imported ${this.boqItems.length} BOQ items from ${file.name}.`;
        this.scheduleWorkflowSave();
        if (this.readyWorkflowReferences.has(this.selectedWorkflowTender)) {
          this.tendersApi.uploadDocument(this.selectedWorkflowTender, 'BOQ Import', file).subscribe({
            next: () => {
              this.boqImportNotice = `Imported ${this.boqItems.length} BOQ items and saved ${file.name} to the tender files.`;
            },
            error: () => {
              this.boqImportNotice = `Imported ${this.boqItems.length} BOQ items, but ${file.name} could not be saved to the tender files. Import it again to retry.`;
            }
          });
        } else {
          this.boqImportNotice = `Imported ${this.boqItems.length} BOQ items, but no saved tender is selected for storing ${file.name}.`;
        }
      } catch {
        this.boqImportNotice = 'Unable to read this workbook. Check that the first sheet contains BOQ rows.';
      }
    };
    reader.onerror = () => {
      this.boqImportNotice = 'Unable to read the selected workbook.';
    };
    reader.readAsArrayBuffer(file);
    (event.target as HTMLInputElement).value = '';
  }

  downloadSampleBoq(): void {
    const rows = [
      ['item no', 'description', 'quantity', 'unit'],
      ['1.01', 'توريد حديد تسليح', 3500, 'متر طولي'],
      ['1.02', 'أعمال دهانات', 12000, 'متر مربع'],
      ['2.01', 'توريد واختبار', 15, 'وحدة']
    ];
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = [{ wch: 14 }, { wch: 38 }, { wch: 14 }, { wch: 18 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'BOQ Items');
    XLSX.writeFile(workbook, 'BOQ-Import-Sample.xlsx');
  }

  exportBoqProposal(): void {
    const issuedDate = [
      this.boqProposalDate.getFullYear(),
      String(this.boqProposalDate.getMonth() + 1).padStart(2, '0'),
      String(this.boqProposalDate.getDate()).padStart(2, '0')
    ].join('-');
    const summary = [
      ['بيانات العرض المالي', 'القيمة / Value'],
      ['المنافسة / Tender', this.selectedWorkflowTenderDetails?.title ?? ''],
      ['تاريخ الإصدار / Issue Date', issuedDate],
      ['إجمالي عدد البنود / Total Items', this.boqItems.length],
      ['إجمالي التكلفة / Total Cost (SAR)', this.boqTotalCost],
      ['إجمالي قيمة العرض / Bid Value (SAR)', this.boqTotalBidValue],
      ['إجمالي الربح / Gross Profit (SAR)', this.boqGrossProfit],
      ['نسبة الربح / Profit Margin', `${this.boqGrossProfitPercent.toFixed(1)}%`],
      ['ضريبة القيمة المضافة (15%) / VAT', this.boqVat],
      ['الإجمالي شامل الضريبة / Total Incl. VAT', this.boqTotalBidValue + this.boqVat]
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summary);
    const itemRows = [
      ['م', 'الوصف', 'الكمية', 'الوحدة', 'سعر الوحدة (ريال)', 'الإجمالي (ريال)'],
      ...this.boqItems.map(item => [
        item.id,
        this.getBoqProposalDescription(item),
        item.quantity,
        this.getBoqProposalUnit(item),
        this.getBoqSellingUnit(item),
        this.getBoqLineTotal(item)
      ])
    ];
    const itemsSheet = XLSX.utils.aoa_to_sheet(itemRows);
    summarySheet['!cols'] = [{ wch: 42 }, { wch: 28 }];
    itemsSheet['!cols'] = [
      { wch: 12 }, { wch: 62 }, { wch: 14 }, { wch: 18 }, { wch: 22 }, { wch: 22 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'ملخص العرض');
    XLSX.utils.book_append_sheet(workbook, itemsSheet, 'جدول الكميات');
    XLSX.writeFile(workbook, `${this.selectedWorkflowTender}-BOQ-Proposal.xlsx`);
  }

  printBoqProposal(): void {
    const componentRoot = document.querySelector<HTMLElement>('.tenders-page');
    const proposalBackdrop = componentRoot?.querySelector<HTMLElement>('.boq-proposal-backdrop');
    if (!componentRoot || !proposalBackdrop) {
      this.boqPdfExportError = 'The proposal preview is not available for printing.';
      return;
    }

    this.boqPdfExportError = '';
    const previousTitle = document.title;
    const printRoot = componentRoot.cloneNode(false) as HTMLElement;
    printRoot.classList.add('boq-print-root', 'printable-area');
    const clonedBackdrop = proposalBackdrop.cloneNode(true) as HTMLElement;
    printRoot.appendChild(clonedBackdrop);

    const sourceElements = [proposalBackdrop, ...Array.from(proposalBackdrop.querySelectorAll<HTMLElement>('*'))];
    const clonedElements = [clonedBackdrop, ...Array.from(clonedBackdrop.querySelectorAll<HTMLElement>('*'))];
    sourceElements.forEach((source, index) => {
      const computedDisplay = window.getComputedStyle(source).display;
      clonedElements[index].style.setProperty('display', computedDisplay, 'important');
    });

    printRoot.style.setProperty('display', 'none');
    printRoot.style.setProperty('position', 'static', 'important');
    printRoot.style.setProperty('width', '100%', 'important');
    clonedBackdrop.style.setProperty('position', 'static', 'important');
    clonedBackdrop.style.setProperty('width', '100%', 'important');
    clonedBackdrop.style.setProperty('height', 'auto', 'important');
    clonedBackdrop.style.setProperty('padding', '0', 'important');
    clonedBackdrop.style.setProperty('overflow', 'visible', 'important');
    clonedBackdrop.style.setProperty('background', '#fff', 'important');

    const clonedDialog = clonedBackdrop.querySelector<HTMLElement>('.boq-proposal-dialog');
    const clonedScroll = clonedBackdrop.querySelector<HTMLElement>('.boq-proposal-scroll');
    const clonedToolbar = clonedBackdrop.querySelector<HTMLElement>('.boq-proposal-toolbar');
    const clonedDocument = clonedBackdrop.querySelector<HTMLElement>('.boq-proposal-document');
    if (clonedDialog) {
      clonedDialog.style.setProperty('display', 'block', 'important');
      clonedDialog.style.setProperty('width', '100%', 'important');
      clonedDialog.style.setProperty('height', 'auto', 'important');
      clonedDialog.style.setProperty('overflow', 'visible', 'important');
      clonedDialog.style.setProperty('border', '0', 'important');
      clonedDialog.style.setProperty('box-shadow', 'none', 'important');
    }
    if (clonedScroll) {
      clonedScroll.style.setProperty('display', 'block', 'important');
      clonedScroll.style.setProperty('overflow', 'visible', 'important');
      clonedScroll.style.setProperty('padding', '0', 'important');
    }
    clonedToolbar?.style.setProperty('display', 'none', 'important');
    if (clonedDocument) {
      clonedDocument.style.setProperty('display', 'block', 'important');
      clonedDocument.style.setProperty('width', '100%', 'important');
      clonedDocument.style.setProperty('max-width', '100%', 'important');
      clonedDocument.style.setProperty('height', 'auto', 'important');
      clonedDocument.style.setProperty('min-height', '0', 'important');
      clonedDocument.style.setProperty('margin', '0', 'important');
      clonedDocument.style.setProperty('padding', '0', 'important');
      clonedDocument.style.setProperty('overflow', 'visible', 'important');
      clonedDocument.style.setProperty('border', '0', 'important');
      clonedDocument.style.setProperty('border-radius', '0', 'important');
      clonedDocument.style.setProperty('box-shadow', 'none', 'important');
    }

    const printStyles = document.createElement('style');
    const cleanup = (): void => {
      document.body.classList.remove('boq-print-mode');
      printRoot.remove();
      printStyles.remove();
      document.title = previousTitle;
    };
    printStyles.textContent = `
      @media print {
        @page { size: A4; margin: 14mm; }
        html, body { width: auto !important; height: auto !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; background: #fff !important; }
        body.boq-print-mode > :not(.boq-print-root) { display: none !important; }
        body.boq-print-mode > .boq-print-root,
        body.boq-print-mode > .boq-print-root * {
          visibility: visible !important;
        }
        body.boq-print-mode > .boq-print-root {
          position: static !important;
          display: block !important;
          width: 100% !important;
          height: auto !important;
          margin: 0 !important;
          background: #fff !important;
          color: #172033 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body.boq-print-mode .boq-print-root .boq-proposal-table,
        body.boq-print-mode .boq-print-root .boq-document-totals,
        body.boq-print-mode .boq-print-root .boq-document-signatures { break-inside: avoid; }
      }
    `;
    document.title = `${this.selectedWorkflowTender}-Proposal`;
    document.body.classList.add('boq-print-mode');
    document.body.appendChild(printRoot);
    document.head.appendChild(printStyles);
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 30000);
  }

  async downloadBoqProposalPdf(): Promise<void> {
    const proposal = document.querySelector<HTMLElement>('.boq-proposal-document');
    if (!proposal) {
      this.boqPdfExportError = 'The proposal preview is not available for PDF export.';
      return;
    }

    this.boqPdfExportError = '';
    this.boqPdfExporting = true;
    try {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const options = {
        margin: 10,
        filename: `${this.selectedWorkflowTender}-Proposal.pdf`,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.boq-document-totals', '.boq-document-signatures'] }
      };
      await html2pdf()
        .set(options)
        .from(proposal)
        .save();
    } catch (error) {
      this.boqPdfExportError = error instanceof Error
        ? `PDF download failed: ${error.message}`
        : 'PDF download failed. Please try again.';
    } finally {
      this.boqPdfExporting = false;
    }
  }

  private mapBoqImportRow(row: Record<string, unknown>, index: number): BoqItem {
    const getValue = (aliases: string[]): unknown => {
      const matchingEntry = Object.entries(row).find(([key]) => {
        const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        return aliases.some(alias => normalizedKey === alias.toLowerCase().replace(/[^a-z0-9]/g, ''));
      });
      return matchingEntry?.[1] ?? '';
    };
    const getNumber = (aliases: string[], fallback: number): number => {
      const parsed = Number(String(getValue(aliases)).replace(/,/g, ''));
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const riskValue = String(getValue(['Risk'])).toLowerCase();
    const risk: BoqItem['risk'] = riskValue === 'high'
      ? 'High'
      : riskValue === 'medium'
        ? 'Medium'
        : 'Low';

    return {
      id: String(getValue(['Item', 'Item no', 'ID', 'Code']) || `${index + 1}.01`),
      description: String(getValue(['Description', 'Item Description', 'Name'])),
      specialty: String(getValue(['Specialty', 'Category']) || 'Other'),
      vendor: String(getValue(['Linked Vendor', 'Vendor', 'Supplier']) || 'Vendor not assigned'),
      quantity: getNumber(['Qty', 'Quantity'], 0),
      unit: String(getValue(['Unit', 'UOM']) || 'Unit'),
      unitCost: getNumber(['Unit Cost', 'Cost'], 0),
      margin: getNumber(['Margin %', 'Margin'], 20),
      risk
    };
  }

  technicalOfferSections: TechnicalOfferSection[] = [
    { title: 'Official Cover Letter & Company Introduction', owner: 'Eng. Habib Ounis (EVP)', progress: 100, documents: ['Official Cover Letter.pdf', 'Company Introduction.pdf', 'Authorization Letter.pdf'] },
    { title: 'Engineering Method Statement & Concreting Works', owner: 'Eng. Tarek Mansour (Sr. Tech Engineer)', progress: 90, documents: ['Method Statement.pdf', 'Concrete Method.pdf', 'Work Plan.pdf', 'Equipment List.pdf', 'Staffing Plan.pdf'] },
    { title: 'Quality Assurance & Quality Control (QA/QC) Plan', owner: 'Eng. Sara Al-Hassan (QA/QC Manager)', progress: 85, documents: ['QA Plan.pdf', 'Inspection Plan.pdf', 'Testing Schedule.pdf', 'Quality Forms.pdf'] },
    { title: 'Health, Safety & Environment (HSE) Safety Plan', owner: 'Eng. Abdullah Al-Shammari (HSE Officer)', progress: 100, documents: ['HSE Plan.pdf', 'Emergency Plan.pdf'] },
    { title: 'Master Project Schedule & Resource Histogram', owner: 'Eng. Khaled Al-Dossary (Planning Engineer)', progress: 75, documents: ['Baseline Schedule.pdf', 'Resource Histogram.pdf', 'CPM Network.pdf', 'Lookahead Plan.pdf', 'Milestone Register.pdf', 'Schedule Narrative.pdf'] }
  ];

  private readonly defaultTechnicalOfferSections: TechnicalOfferSection[] = structuredClone(this.technicalOfferSections);

  selectedTechnicalOfferSectionIndex = 0;
  technicalOfferTemplateEditing = false;
  technicalOfferNotice = '';

  readonly technicalOfferCertificates = [
    { name: 'شهادة الهيئة السعودية للمهندسين (SCE)', status: '✓ معتمدة' },
    { name: 'ترخيص الدفاع المدني لمصانع الخرسانة', status: '✓ معتمدة' }
  ];

  readonly technicalOfferTemplates: TechnicalOfferTemplatePreview[] = [
    {
      name: 'Official Government Tender Cover Letter Template',
      draft: 'We hereby certify that Basmat Al-Mamar Holding commits to 100% compliance with RFP technical specifications & delivery schedules.',
      certificates: this.technicalOfferCertificates,
      saved: false
    },
    {
      name: 'Concrete Pouring Method Statement Standard',
      draft: 'We hereby certify that Basmat Al-Mamar Holding commits to 100% compliance with RFP technical specifications & delivery schedules.',
      certificates: this.technicalOfferCertificates,
      saved: false
    },
    {
      name: 'QA/QC Lab Testing & Material Inspection Plan',
      draft: 'We hereby certify that Basmat Al-Mamar Holding commits to 100% compliance with RFP technical specifications & delivery schedules.',
      certificates: this.technicalOfferCertificates,
      saved: false
    },
    {
      name: 'Civil Defense & Site Safety Protocol Guide',
      draft: 'We hereby certify that Basmat Al-Mamar Holding commits to 100% compliance with RFP technical specifications & delivery schedules.',
      certificates: this.technicalOfferCertificates,
      saved: false
    },
    {
      name: 'Primavera P6 Baseline Schedule Template',
      draft: 'We hereby certify that Basmat Al-Mamar Holding commits to 100% compliance with RFP technical specifications & delivery schedules.',
      certificates: this.technicalOfferCertificates,
      saved: false
    }
  ];

  private readonly defaultTechnicalOfferTemplates: TechnicalOfferTemplatePreview[] = structuredClone(this.technicalOfferTemplates);

  get activeTechnicalOfferTemplate(): TechnicalOfferTemplatePreview {
    return this.technicalOfferTemplates[this.selectedTechnicalOfferSectionIndex];
  }

  get technicalOfferTemplateSaved(): boolean {
    return this.activeTechnicalOfferTemplate.saved;
  }

  get technicalOfferProgress(): number {
    if (!this.technicalOfferSections.length) {
      return 0;
    }
    return Math.round(
      this.technicalOfferSections.reduce((total, section) => total + section.progress, 0) /
      this.technicalOfferSections.length
    );
  }

  get completedTechnicalOfferSections(): number {
    return this.technicalOfferSections.filter(section => section.progress === 100).length;
  }

  onTechnicalOfferFilesSelected(section: TechnicalOfferSection, event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    section.documents = [...section.documents, ...files.map(file => file.name)];
    this.technicalOfferNotice = files.length
      ? `${files.length} document${files.length === 1 ? '' : 's'} attached to ${section.title}.`
      : '';
    input.value = '';
    this.scheduleWorkflowSave();
    for (const file of files) {
      this.tendersApi.uploadDocument(this.selectedWorkflowTender, section.title, file).subscribe({
        error: () => {
          const failedFileIndex = section.documents.lastIndexOf(file.name);
          if (failedFileIndex >= 0) {
            section.documents.splice(failedFileIndex, 1);
            this.scheduleWorkflowSave();
          }
          this.technicalOfferNotice = `Could not save ${file.name} to the tender files. Select it again to retry.`;
        }
      });
    }
  }

  saveTechnicalOfferTemplate(): void {
    this.technicalOfferTemplateEditing = false;
    this.activeTechnicalOfferTemplate.saved = true;
    this.technicalOfferNotice = 'Template draft saved.';
    this.saveWorkflowDataNow();
  }

  selectTechnicalOfferSection(index: number): void {
    this.selectedTechnicalOfferSectionIndex = index;
    this.technicalOfferTemplateEditing = false;
    this.technicalOfferNotice = '';
  }

  downloadTechnicalOfferToc(): void {
    const toc = [
      `CONTENTS - ${this.selectedWorkflowTender}`,
      this.selectedWorkflowTenderDetails?.title ?? '',
      '',
      ...this.technicalOfferSections.map((section, index) => `${index + 1}. ${section.title} - ${section.progress}%`)
    ].join('\n');
    this.downloadTechnicalOfferFile(toc, `${this.selectedWorkflowTender}-Technical-Offer-TOC.txt`, 'text/plain');
    this.technicalOfferNotice = 'Technical offer contents downloaded.';
  }

  generateTechnicalOfferPdf(): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.technicalOfferNotice = 'Allow pop-ups to open the final PDF print view.';
      return;
    }

    const sectionsHtml = this.technicalOfferSections.map((section, index) =>
      `<section><h2>${index + 1}. ${this.escapeTechnicalOfferHtml(section.title)}</h2><p>Responsible: ${this.escapeTechnicalOfferHtml(section.owner)}</p><p>Completion: ${section.progress}%</p><ul>${section.documents.map(document => `<li>${this.escapeTechnicalOfferHtml(document)}</li>`).join('')}</ul></section>`
    ).join('');
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${this.escapeTechnicalOfferHtml(this.selectedWorkflowTender)} Technical Offer</title><style>body{font:14px Arial,sans-serif;color:#172033;margin:36px}h1{color:#075176;border-bottom:2px solid #078fd4;padding-bottom:12px}h2{font-size:17px}section{padding:16px 0;border-bottom:1px solid #dce6f1}li{margin:5px 0}.meta{color:#627994}</style></head><body><h1>Technical Offer - ${this.escapeTechnicalOfferHtml(this.selectedWorkflowTender)}</h1><p class="meta">${this.escapeTechnicalOfferHtml(this.selectedWorkflowTenderDetails?.title ?? '')} · ${this.technicalOfferProgress}% complete</p><h2>${this.escapeTechnicalOfferHtml(this.activeTechnicalOfferTemplate.name)}</h2><p>${this.escapeTechnicalOfferHtml(this.activeTechnicalOfferTemplate.draft)}</p>${sectionsHtml}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    this.technicalOfferNotice = 'Final offer opened in the print dialog. Choose Save as PDF to export.';
  }

  private downloadTechnicalOfferFile(content: string, filename: string, contentType: string): void {
    const file = new Blob([content], { type: `${contentType};charset=utf-8` });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  private escapeTechnicalOfferHtml(value: string): string {
    return value.replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character] ?? character);
  }

  get workflowStages(): WorkflowStage[] {
    let stages = this.workflowStagesByTender.get(this.selectedWorkflowTender);
    if (!stages) {
      stages = this.workflowStageTemplates.map(stage => ({
        ...stage,
        criteria: [...stage.criteria],
        checkedCriteria: [...stage.checkedCriteria]
      }));
      this.workflowStagesByTender.set(this.selectedWorkflowTender, stages);
    }
    return stages;
  }

  get activeWorkflowStage(): WorkflowStage {
    return this.workflowStages[this.activeWorkflowStageIndex];
  }

  get selectedWorkflowOutcome(): WorkflowOutcome | null {
    return this.workflowOutcomesByTender.get(this.selectedWorkflowTender) ?? null;
  }

  isWorkflowStageLocked(index: number): boolean {
    const outcomeExcludesStage =
      (index === this.awardOutcomeStageIndex && this.selectedWorkflowOutcome === 'loss') ||
      (index === this.lossOutcomeStageIndex && this.selectedWorkflowOutcome === 'award');
    return index > this.unlockedWorkflowStageIndex || outcomeExcludesStage;
  }

  get selectedWorkflowTenderDetails() {
    return this.workflowTenders.find(
      tender => tender.reference === this.selectedWorkflowTender
    );
  }

  get checkedActiveWorkflowCriteriaCount(): number {
    return this.activeWorkflowStage.checkedCriteria.filter(Boolean).length;
  }

  get canCompleteActiveWorkflowStage(): boolean {
    return this.activeWorkflowStage.checkedCriteria.every(Boolean);
  }

  get completedWorkflowStageCount(): number {
    return this.workflowStages.filter(stage => stage.completed).length;
  }

  get workflowStageProgress(): number {
    return (this.completedWorkflowStageCount / this.workflowStages.length) * 100;
  }

  selectWorkflowStage(index: number): void {
    if (this.isWorkflowStageLocked(index)) {
      if (index === this.awardOutcomeStageIndex || index === this.lossOutcomeStageIndex) {
        this.stageNavigationNotice = `Stage ${index + 1} is unavailable because ${this.selectedWorkflowOutcome === 'award' ? 'Award (Won)' : 'Loss'} was selected.`;
        return;
      }
      this.stageNavigationNotice = `Stage ${index + 1} is locked. Complete "${this.workflowStages[index - 1].name}" first.`;
      return;
    }

    this.activeWorkflowStageIndex = index;
    this.stageNavigationNotice = '';
    this.scheduleWorkflowSave();
  }

  directJumpToWorkflowStage(index: number): void {
    if (this.isWorkflowStageLocked(index) && this.selectedWorkflowOutcome !== null) {
      this.stageNavigationNotice = `Stage ${index + 1} is unavailable because ${this.selectedWorkflowOutcome === 'award' ? 'Award (Won)' : 'Loss'} was selected.`;
      return;
    }

    this.unlockedWorkflowStageIndex = this.workflowStages.length - 1;
    this.activeWorkflowStageIndex = index;
    this.stageNavigationNotice = '';
    this.workflowStageIndexesByTender.set(this.selectedWorkflowTender, {
      active: index,
      unlocked: this.unlockedWorkflowStageIndex
    });
    this.scheduleWorkflowSave();
  }

  /**
   * Resets the per-tender, editable workflow collections to
   * their default (company template) values.
   *
   * These collections live as single component fields, so without
   * a reset the state of the previously opened tender would
   * leak into the next one whenever that tender has no saved
   * persisted workflow data of its own (and then be written back to the
   * wrong record on the next autosave).
   */
  private resetWorkflowStateToDefaults(): void {
    this.decisionCriteria.splice(
      0,
      this.decisionCriteria.length,
      ...structuredClone(this.defaultDecisionCriteria)
    );
    this.decisionMatrixSaved = false;
    this.boqItems = structuredClone(this.defaultBoqItems);
    this.technicalOfferSections = structuredClone(this.defaultTechnicalOfferSections);
    this.technicalOfferTemplates.splice(
      0,
      this.technicalOfferTemplates.length,
      ...structuredClone(this.defaultTechnicalOfferTemplates)
    );
    this.newTender = structuredClone(this.defaultTenderState);
  }

  selectWorkflowTender(reference: string): void {
    if (this.workflowSaveTimer) {
      clearTimeout(this.workflowSaveTimer);
      this.workflowSaveTimer = undefined;
    }
    this.saveWorkflowDataNow(this.selectedWorkflowTender);
    this.workflowStageIndexesByTender.set(this.selectedWorkflowTender, {
      active: this.activeWorkflowStageIndex,
      unlocked: this.unlockedWorkflowStageIndex
    });
    this.selectedWorkflowTender = reference;
    this.savePreference('tenders.selected-tender', reference);
    const savedIndexes = this.workflowStageIndexesByTender.get(reference);
    this.activeWorkflowStageIndex = savedIndexes?.active ?? 0;
    this.unlockedWorkflowStageIndex = savedIndexes?.unlocked ?? 0;
    this.stageNavigationNotice = '';
    this.resetWorkflowStateToDefaults();
    this.loadTenderData(reference);
  }

  setWorkflowCriterion(criterionIndex: number, checked: boolean): void {
    if (this.activeWorkflowStage.completed) {
      return;
    }

    this.activeWorkflowStage.checkedCriteria[criterionIndex] = checked;
    this.scheduleWorkflowSave();
  }

  checkAllActiveWorkflowCriteria(): void {
    if (!this.activeWorkflowStage.completed) {
      this.activeWorkflowStage.checkedCriteria.fill(true);
      this.stageNavigationNotice = '';
      this.scheduleWorkflowSave();
    }
  }

  resetActiveWorkflowCriteria(): void {
    if (!this.activeWorkflowStage.completed) {
      this.activeWorkflowStage.checkedCriteria.fill(false);
      this.stageNavigationNotice = '';
      this.scheduleWorkflowSave();
    }
  }

  advanceWorkflowStage(): void {
    if (!this.canCompleteActiveWorkflowStage) {
      this.stageNavigationNotice = 'Complete all mandatory criteria before advancing.';
      return;
    }

    if (this.activeWorkflowStageIndex === this.awaitResultStageIndex) {
      if (this.selectedWorkflowOutcome === null) {
        this.stageNavigationNotice = 'Select Award or Loss below to continue from Await Result.';
        return;
      }

      this.activeWorkflowStageIndex = this.selectedWorkflowOutcome === 'award'
        ? this.awardOutcomeStageIndex
        : this.lossOutcomeStageIndex;
      this.scheduleWorkflowSave();
      return;
    }

    this.completeActiveWorkflowStage();
  }

  selectAwaitResultOutcome(outcome: WorkflowOutcome): void {
    if (!this.canCompleteActiveWorkflowStage) {
      this.stageNavigationNotice = 'Complete all Await Result criteria before choosing an outcome.';
      return;
    }

    const existingOutcome = this.selectedWorkflowOutcome;
    if (existingOutcome !== null) {
      this.stageNavigationNotice = `The ${existingOutcome === 'award' ? 'Award (Won)' : 'Loss'} outcome has already been selected for this tender.`;
      return;
    }

    this.workflowStages[this.awaitResultStageIndex].completed = true;
    this.workflowOutcomesByTender.set(this.selectedWorkflowTender, outcome);
    const outcomeStageIndex = outcome === 'award'
      ? this.awardOutcomeStageIndex
      : this.lossOutcomeStageIndex;
    this.unlockedWorkflowStageIndex = Math.max(this.unlockedWorkflowStageIndex, outcomeStageIndex);
    this.activeWorkflowStageIndex = outcomeStageIndex;
    this.workflowStageIndexesByTender.set(this.selectedWorkflowTender, {
      active: outcomeStageIndex,
      unlocked: this.unlockedWorkflowStageIndex
    });
    this.stageNavigationNotice = '';
    this.saveWorkflowDataNow();
  }

  openTenderCancellationStage(): void {
    const finalStageIndex = this.workflowStages.length - 1;
    if (this.unlockedWorkflowStageIndex < finalStageIndex) {
      const prerequisite = this.workflowStages[this.unlockedWorkflowStageIndex];
      this.stageNavigationNotice = `Tender cancellation is locked until Stage 21. Complete "${prerequisite.name}" first.`;
      return;
    }

    this.activeWorkflowStageIndex = finalStageIndex;
    this.stageNavigationNotice = 'Stage 21 cancellation review is open. Complete its criteria to proceed.';
    this.scheduleWorkflowSave();
  }

  completeActiveWorkflowStage(): void {
    const stage = this.activeWorkflowStage;
    if (!stage.checkedCriteria.every(Boolean)) {
      return;
    }

    stage.completed = true;
    this.stageNavigationNotice = '';
    const nextIncompleteStageIndex = this.workflowStages.findIndex(
      (nextStage, index) => index > this.activeWorkflowStageIndex &&
        !nextStage.completed && !this.isWorkflowStageLocked(index)
    );
    if (nextIncompleteStageIndex >= 0) {
      this.unlockedWorkflowStageIndex = Math.max(
        this.unlockedWorkflowStageIndex,
        nextIncompleteStageIndex
      );
      this.activeWorkflowStageIndex = nextIncompleteStageIndex;
    }
    this.saveWorkflowDataNow();
  }

  get selectedWorkflowTitle(): string {
    return this.workflowTabLabels[this.selectedWorkflowTab];
  }

  get selectedWorkflowBadge(): string {
    return this.workflowTabBadges[this.selectedWorkflowTab];
  }

  get selectedWorkflowSummary(): string[] {
    return this.workflowTabSummary[this.selectedWorkflowTab];
  }

  setWorkflowTab(tab: WorkflowTab): void {
    this.selectedWorkflowTab = tab;
    this.savePreference('tenders.active-tab', tab);
    this.scheduleWorkflowSave();
  }

  resetToFirstPage(): void {
    this.selectedWorkflowTab = 'pipeline';
    this.pipelineViewMode = 'board';
    this.pipelineSearchQuery = '';
    this.selectedPipelineSector = 'All Sectors';
    this.selectedAnalyticsSector = 'All Sectors';
    this.selectedAnalyticsPeriod = 'All Time';
    this.selectedAnalyticsView = this.analyticsViews[0];
    this.selectedDecisionCategory = 'All 13 Criteria';
    this.selectedBoqSpecialty = 'All Items';
    this.selectedTechnicalOfferSectionIndex = 0;
    this.selectedQuickViewTender = null;
  }

  setPipelineViewMode(mode: 'board' | 'list'): void {
    this.pipelineViewMode = mode;
    this.savePreference('tenders.pipeline-view', mode);
  }

  savePipelineFilters(): void {
    if (this.pipelinePreferenceTimer) clearTimeout(this.pipelinePreferenceTimer);
    this.pipelinePreferenceTimer = setTimeout(() => {
      this.pipelinePreferenceTimer = undefined;
      this.savePipelinePreferences();
    }, 300);
  }

  private savePipelinePreferences(): void {
    this.savePreference('tenders.pipeline-search', this.pipelineSearchQuery);
    this.savePreference('tenders.pipeline-sector', this.selectedPipelineSector);
  }

  private savePreference(key: string, value: string): void {
    this.appPreferences[key] = value;
    this.appPreferencesService.save(key, value);
  }

  private restoreSelectedTender(): void {
    const savedReference = this.appPreferences['tenders.selected-tender'];
    if (savedReference && this.tenderRecords.some(tender => tender.reference === savedReference)) {
      this.selectedWorkflowTender = savedReference;
    } else if (this.tenderRecords.length &&
        !this.tenderRecords.some(tender => tender.reference === this.selectedWorkflowTender)) {
      this.selectedWorkflowTender = this.tenderRecords[0].reference;
    }
    if (this.tenderRecords.some(tender => tender.reference === this.selectedWorkflowTender)) {
      this.loadTenderData(this.selectedWorkflowTender);
    }
  }

  loadTendersFromApi(): void {
    this.isLoadingTenders = true;
    // Fetch all tenders to ensure filters (like sector) don't shrink the available options
    // and all statuses are represented in the pipeline columns.
    this.tendersApi.list().subscribe({
      next: records => {
        this.updateAvailableSectors(records);
        this.applyLoadedTenderRecords(records);
      },
      error: () => {
        this.tenderApiMessage = 'Failed to load tenders from server.';
        this.isLoadingTenders = false;
      }
    });
  }

  private updateAvailableSectors(records: TenderRecord[]): void {
    const sectors = new Set(records.map(t => t.sector).filter(s => !!s));
    this.allSectors = ['All Sectors', ...Array.from(sectors).sort()];
  }

  private applyLoadedTenderRecords(records: TenderRecord[]): void {
    this.tenderApiMessage = '';
    this.tenderRecords = records;
    this.workflowTenders = records.map(tender => ({
      reference: tender.reference,
      title: tender.title,
      value: `${new Intl.NumberFormat('en-US').format(Number(tender.tenderValue) || 0)} ${tender.currency}`
    }));
    this.analyticsTenders = records.map(tender => ({
      reference: tender.reference,
      title: tender.title,
      client: tender.clientAuthority,
      sector: tender.sector,
      status: this.normalizeAnalyticsStatus(tender.status),
      bond: Number(tender.bidBond) || 0,
      value: Number(tender.tenderValue) || 0,
      days: Math.max(1, Math.floor((Date.now() - Date.parse(tender.createdAt)) / 86400000)),
      quarter: this.getQuarterLabel(tender.updatedAt)
    }));
    this.pipelineBids = records.flatMap(tender => {
      const stage = this.mapTenderStatusToPipelineStage(tender.status);
      return stage ? [{ stage, value: Number(tender.tenderValue) || 0 }] : [];
    });
    if (this.preferencesLoaded) {
      this.restoreSelectedTender();
    } else if (records.length &&
        !records.some(tender => tender.reference === this.selectedWorkflowTender)) {
      this.selectedWorkflowTender = records[0].reference;
    }
    if (!this.allSectors.includes(this.selectedPipelineSector)) {
      this.selectedPipelineSector = 'All Sectors';
      this.savePipelineFilters();
    }
    this.isLoadingTenders = false;
  }

  private buildFallbackTenderRecords(): TenderRecord[] {
    const now = new Date().toISOString();
    return this.analyticsTenders.map((tender, index) => ({
      id: index + 1,
      reference: tender.reference,
      title: tender.title,
      clientAuthority: tender.client,
      sector: tender.sector,
      status: tender.status,
      currency: 'SAR',
      tenderValue: tender.value,
      bidBond: tender.bond,
      currentStage: 1,
      version: 0,
      createdAt: now,
      updatedAt: now
    }));
  }

  private normalizeAnalyticsStatus(status: string): AnalyticsTender['status'] {
    const knownStatuses: AnalyticsTender['status'][] = [
      'Draft', 'Under Review', 'Clarification', 'In Progress', 'Submitted', 'Won', 'Lost'
    ];
    return knownStatuses.find(value => value.toLowerCase() === status.toLowerCase()) ?? 'In Progress';
  }

  private mapTenderStatusToPipelineStage(status: string): PipelineBid['stage'] | null {
    switch (status.toLowerCase()) {
      case 'draft': return 'Drafts';
      case 'under review':
      case 'in progress': return 'Under Review';
      case 'clarification': return 'Clarification';
      case 'submitted': return 'Submitted';
      case 'won': return 'Won Bids';
      case 'lost': return 'Lost Bids';
      default: return null;
    }
  }

  private getQuarterLabel(dateValue: string): string {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return 'Q2 2026';
    }
    return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
  }

  private loadTenderData(reference: string): void {
    this.readyWorkflowReferences.delete(reference);
    this.tendersApi.get(reference).subscribe({
      next: detail => {
        if (reference !== this.selectedWorkflowTender) {
          return;
        }
        this.applyTenderDetail(detail, reference);
        this.readyWorkflowReferences.add(reference);
        if (!detail.workflowData) {
          this.saveWorkflowDataNow(reference);
        }
      },
      error: () => {
        if (reference === this.selectedWorkflowTender) {
          this.tenderApiMessage = `Could not load saved workflow data for ${reference}.`;
        }
      }
    });
  }

  private applyTenderDetail(detail: TenderDetail, reference: string): void {
    this.applyingWorkflowData = true;
    try {
      if (detail.formData) {
        this.newTender = {
          ...this.newTender,
          ...detail.formData,
          estimatedValue: this.formNumber(detail.formData.estimatedValue),
          initialBond: this.formNumber(detail.formData.initialBond),
          rfpDocumentCost: this.formNumber(detail.formData.rfpDocumentCost),
          executionDurationMonths: detail.formData.executionDurationMonths,
          winProbability: detail.formData.winProbability
        };
      }
      const saved = detail.workflowData;
      if (saved) {
        const stages = this.workflowStageTemplates.map((stage, index) => {
          const persisted = saved.workflowStages.find(item => item.stageIndex === index);
          return {
            ...stage,
            criteria: [...stage.criteria],
            checkedCriteria: persisted?.checkedCriteria ?? [...stage.checkedCriteria],
            completed: persisted?.completed ?? stage.completed
          };
        });
        this.workflowStagesByTender.set(reference, stages);
        this.activeWorkflowStageIndex = Math.max(0, Math.min(20, saved.activeStageIndex));
        this.unlockedWorkflowStageIndex = Math.max(0, Math.min(20, saved.unlockedStageIndex));
        if (saved.workflowOutcome === 'award' || saved.workflowOutcome === 'loss') {
          this.workflowOutcomesByTender.set(reference, saved.workflowOutcome);
        } else {
          this.workflowOutcomesByTender.delete(reference);
        }
        this.decisionCriteria.splice(0, this.decisionCriteria.length, ...saved.decisionCriteria);
        this.decisionMatrixSaved = saved.decisionMatrixSaved;
        this.boqItems = saved.boqItems.map(item => ({
          id: item.id,
          description: item.description,
          specialty: item.specialty,
          vendor: item.vendor,
          quantity: item.quantity,
          unit: item.unit,
          unitCost: item.unitCost,
          margin: item.margin,
          risk: item.risk,
          materialCost: item.materialCost,
          laborCost: item.laborCost,
          equipmentCost: item.equipmentCost
        }));
        this.technicalOfferSections = saved.technicalOfferSections.map(section => ({ ...section }));
        this.technicalOfferTemplates.splice(
          0,
          this.technicalOfferTemplates.length,
          ...this.defaultTechnicalOfferTemplates.map((template, index) => ({
            ...template,
            ...(saved.technicalOfferTemplates[index] ?? {})
          }))
        );
      }
    } finally {
      this.applyingWorkflowData = false;
    }
  }

  scheduleWorkflowSave(): void {
    if (this.applyingWorkflowData || !this.readyWorkflowReferences.has(this.selectedWorkflowTender)) {
      return;
    }
    if (this.workflowSaveTimer) {
      clearTimeout(this.workflowSaveTimer);
    }
    this.workflowSaveTimer = setTimeout(() => {
      this.workflowSaveTimer = undefined;
      this.saveWorkflowDataNow();
    }, 500);
  }

  saveWorkflowDataNow(reference = this.selectedWorkflowTender): void {
    if (this.applyingWorkflowData || !this.readyWorkflowReferences.has(reference)) {
      return;
    }
    const workflowData: TenderWorkflowData = {
      activeStageIndex: this.activeWorkflowStageIndex,
      unlockedStageIndex: this.unlockedWorkflowStageIndex,
      workflowOutcome: this.selectedWorkflowOutcome,
      decisionMatrixSaved: this.decisionMatrixSaved,
      workflowStages: this.workflowStages.map((stage, stageIndex) => ({
        stageIndex,
        checkedCriteria: [...stage.checkedCriteria],
        completed: stage.completed
      })),
      decisionCriteria: this.decisionCriteria.map(criterion => ({ ...criterion })),
      boqItems: this.boqItems.map(item => {
        const breakdown = this.getBoqCostBreakdown(item);
        const sellingUnitPrice = this.getBoqSellingUnit(item);
        return {
          id: item.id,
          description: item.description,
          specialty: item.specialty,
          vendor: item.vendor,
          quantity: item.quantity,
          unit: item.unit,
          unitCost: item.unitCost,
          margin: item.margin,
          risk: item.risk,
          materialCost: breakdown.material,
          laborCost: breakdown.labor,
          equipmentCost: breakdown.equipment,
          sellingUnitPrice,
          lineTotal: sellingUnitPrice * item.quantity
        };
      }),
      technicalOfferSections: this.technicalOfferSections.map(section => ({ ...section, documents: [...section.documents] })),
      technicalOfferTemplates: this.technicalOfferTemplates.map(({ name, draft, saved }) => ({ name, draft, saved })),
      totalCost: this.boqTotalCost,
      totalBidValue: this.boqTotalBidValue,
      grossProfit: this.boqGrossProfit,
      grossProfitPercent: this.boqGrossProfitPercent,
      vat: this.boqVat,
      totalIncludingVat: this.boqTotalBidValue + this.boqVat
    };
    this.pendingWorkflowSaves.set(reference, workflowData);
    this.flushWorkflowSave(reference);
  }

  retryWorkflowSave(): void {
    const reference = this.selectedWorkflowTender;
    if (this.failedWorkflowSaves.has(reference)) {
      this.flushWorkflowSave(reference);
    }
  }

  get canRetryWorkflowSave(): boolean {
    return this.failedWorkflowSaves.has(this.selectedWorkflowTender);
  }

  private flushWorkflowSave(reference: string): void {
    if (this.workflowSaveInProgress.has(reference)) {
      return;
    }
    const workflowData = this.pendingWorkflowSaves.get(reference);
    if (!workflowData) {
      return;
    }
    this.pendingWorkflowSaves.delete(reference);
    this.workflowSaveInProgress.add(reference);
    this.tendersApi.saveWorkflowData(reference, workflowData).subscribe({
      next: () => {
        this.workflowSaveInProgress.delete(reference);
        if (this.pendingWorkflowSaves.has(reference)) {
          this.flushWorkflowSave(reference);
        } else {
          this.failedWorkflowSaves.delete(reference);
          if (reference === this.selectedWorkflowTender &&
              this.tenderApiMessage === `Workflow changes for ${reference} could not be saved. Retry the save.`) {
            this.tenderApiMessage = '';
          }
        }
      },
      error: () => {
        this.workflowSaveInProgress.delete(reference);
        if (!this.pendingWorkflowSaves.has(reference)) {
          this.pendingWorkflowSaves.set(reference, workflowData);
        }
        this.failedWorkflowSaves.add(reference);
        if (reference === this.selectedWorkflowTender) {
          this.tenderApiMessage = `Workflow changes for ${reference} could not be saved. Retry the save.`;
        }
      }
    });
  }

  private formNumber(value: number | string | null): number | null {
    if (value === null || value === '') {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  pipelineBids: PipelineBid[] = [];

  get totalBids(): number {
    return this.pipelineBids.length;
  }

  getStageCount(stage: PipelineBid['stage']): number {
    return this.getTendersForPipelineStage(stage).length;
  }

  getStageTotal(stage: PipelineBid['stage']): string {
    const total = this.getTendersForPipelineStage(stage)
      .reduce((sum, tender) => sum + (Number(tender.tenderValue) || 0), 0);
    
    return `${this.formatCompactNumber(total)} SAR`;
  }

  private formatCompactNumber(value: number): string {
    if (value >= 1_000_000) {
      return (value / 1_000_000).toFixed(1) + ' M';
    }
    if (value >= 1_000) {
      return (value / 1_000).toFixed(1) + ' K';
    }
    return value.toString();
  }

  get filteredPipelineTenders(): TenderRecord[] {
    const query = this.pipelineSearchQuery.trim().toLowerCase();
    return this.tenderRecords.filter(tender =>
      (this.selectedPipelineSector === 'All Sectors' || tender.sector === this.selectedPipelineSector) &&
      (!query || `${tender.reference} ${tender.title} ${tender.clientAuthority}`.toLowerCase().includes(query))
    );
  }

  get pipelineSectorOptions(): string[] {
    return this.allSectors;
  }

  getTendersForPipelineStage(stage: PipelineBid['stage']): TenderRecord[] {
    return this.filteredPipelineTenders.filter(tender => this.mapTenderStatusToPipelineStage(tender.status) === stage);
  }

  getPipelineStageClass(stage: PipelineBid['stage']): string {
    const stageClassByLabel: Record<PipelineBid['stage'], string> = {
      Drafts: 'drafts',
      'Under Review': 'review',
      Clarification: 'clarification',
      Submitted: 'submitted',
      'Won Bids': 'won',
      'Lost Bids': 'lost'
    };
    return stageClassByLabel[stage];
  }

  selectTenderFromPipeline(tender: TenderRecord): void {
    this.openTenderQuickView(tender);
  }

  onTenderDrop(event: CdkDragDrop<TenderRecord[]>): void {
    if (event.previousContainer === event.container) {
      return;
    }

    const tender = event.item.data as TenderRecord;
    const newStage = event.container.id as PipelineBid['stage'];
    this.updateTenderPipelineStatus(tender, newStage);
  }

  updateTenderPipelineStatus(tender: TenderRecord, pipelineStage: PipelineBid['stage']): void {
    const statusByStage: Record<PipelineBid['stage'], string> = {
      Drafts: 'Draft',
      'Under Review': 'Under Review',
      Clarification: 'Clarification',
      Submitted: 'Submitted',
      'Won Bids': 'Won',
      'Lost Bids': 'Lost'
    };
    this.updateTenderRecordStatus(tender, statusByStage[pipelineStage]);
  }

  updateTenderRecordStatus(tender: TenderRecord, newStatus: string): void {
    const previousStatus = tender.status;
    tender.status = newStatus;
    const request: TenderUpsertRequest = {
      reference: tender.reference,
      title: tender.title,
      clientAuthority: tender.clientAuthority,
      sector: tender.sector,
      status: tender.status,
      currency: tender.currency,
      tenderValue: Number(tender.tenderValue) || 0,
      bidBond: Number(tender.bidBond) || 0
    };
    this.tendersApi.update(tender.reference, request).subscribe({
      next: () => this.loadTendersFromApi(),
      error: (error: { error?: { message?: string } }) => {
        tender.status = previousStatus;
        this.tenderApiMessage = error.error?.message ?? `Could not update ${tender.reference}.`;
      }
    });
  }


  // =========================================================
  // TENDER QUICK VIEW MODAL
  // =========================================================

  showTenderQuickViewModal = false;
  selectedQuickViewTender: TenderRecord | null = null;
  quickViewIntelligenceMode: 'risk' | 'cost' | null = null;
  quickViewIntelligenceLoading = false;
  quickViewIntelligenceError = '';
  quickViewAiReport = '';
  quickViewAiSources: { title: string; url: string }[] = [];
  quickViewReportData: ProfessionalAiReport | null = null;

  openTenderQuickView(tender: TenderRecord): void {
    this.selectedQuickViewTender = tender;
    this.resetQuickViewIntelligence();
    this.showTenderQuickViewModal = true;
    document.body.style.overflow = 'hidden';
  }

  closeTenderQuickView(): void {
    this.showTenderQuickViewModal = false;
    this.selectedQuickViewTender = null;
    this.resetQuickViewIntelligence();
    document.body.style.overflow = '';
  }

  analyzeQuickViewTenderRisk(): void {
    const tender = this.selectedQuickViewTender;
    if (!tender || this.quickViewIntelligenceLoading) return;
    this.generateQuickViewReport(tender, 'risk');
  }

  estimateQuickViewTenderCost(): void {
    const tender = this.selectedQuickViewTender;
    if (!tender || this.quickViewIntelligenceLoading) return;
    this.generateQuickViewReport(tender, 'cost');
  }

  private generateQuickViewReport(tender: TenderRecord, mode: 'risk' | 'cost'): void {
    this.resetQuickViewIntelligence();
    this.quickViewIntelligenceLoading = true;
    this.quickViewIntelligenceMode = mode;
    const request = mode === 'risk'
      ? this.aiReportsApi.analyzeTenderRisk(tender.reference)
      : this.aiReportsApi.estimateTenderCost(tender.reference);
    request.subscribe({
      next: result => {
        if (this.selectedQuickViewTender?.reference !== tender.reference) return;
        this.quickViewIntelligenceLoading = false;
        this.quickViewAiReport = result.report;
        this.quickViewAiSources = result.sources ?? [];
        this.quickViewReportData = result;
      },
      error: (error: { error?: { message?: string } }) => {
        if (this.selectedQuickViewTender?.reference !== tender.reference) return;
        this.quickViewIntelligenceLoading = false;
        this.quickViewIntelligenceMode = null;
        this.quickViewIntelligenceError =
          error.error?.message ?? `Could not load saved details for ${tender.reference}.`;
      }
    });
  }

  private resetQuickViewIntelligence(): void {
    this.quickViewIntelligenceMode = null;
    this.quickViewIntelligenceLoading = false;
    this.quickViewIntelligenceError = '';
    this.quickViewAiReport = '';
    this.quickViewAiSources = [];
    this.quickViewReportData = null;
  }

  navigateToTenderSection(tab: WorkflowTab): void {
    if (!this.selectedQuickViewTender) return;
    
    this.selectWorkflowTender(this.selectedQuickViewTender.reference);
    this.setWorkflowTab(tab);
    this.closeTenderQuickView();
  }

  // =========================================================
  // REGISTER NEW TENDER
  // =========================================================

  showRegisterTenderModal = false;
  isEditingTender = false;
  editTenderReference: string | null = null;
  registerTenderTab = 1;

  registerTenderError = '';

  selectedRfpFile: File | null = null;


  // =========================================================
  // NEW TENDER FORM
  // =========================================================

  readonly masterClientOptions: MasterClientOption[] = [
    {
      value: 'Royal Commission for Jubail & Yanbu',
      ar: 'الهيئة الملكية للجبيل وينبع',
      en: 'Royal Commission for Jubail & Yanbu'
    },
    {
      value: 'Saudi Aramco Oil Company',
      ar: 'شركة أرامكو السعودية',
      en: 'Saudi Aramco Oil Company'
    },
    {
      value: 'Riyadh Region Municipality (MOMRAH)',
      ar: 'أمانة منطقة الرياض (أمانة الرياض)',
      en: 'Riyadh Region Municipality (MOMRAH)'
    },
    {
      value: 'Ministry of Health',
      ar: 'وزارة الصحة',
      en: 'Ministry of Health'
    },
    {
      value: 'Ministry of Transport & Logistics',
      ar: 'وزارة النقل والخدمات اللوجستية',
      en: 'Ministry of Transport & Logistics'
    },
    {
      value: 'Ministry of Housing (NHC)',
      ar: 'وزارة الإسكان ( الشركة الوطنية)',
      en: 'Ministry of Housing (NHC)'
    },
    {
      value: 'Ministry of Education',
      ar: 'وزارة التعليم',
      en: 'Ministry of Education'
    },
    {
      value: 'NEOM Company',
      ar: 'شركة نيوم',
      en: 'NEOM Company'
    },
    {
      value: 'Red Sea Global',
      ar: 'البحر الأحمر العالمية',
      en: 'Red Sea Global'
    },
    {
      value: 'King Salman Park Foundation',
      ar: 'مؤسسة سلمان بارك',
      en: 'King Salman Park Foundation'
    },
    {
      value: 'Mawani Port Authority',
      ar: 'الهيئة العامة للموانئ',
      en: 'Mawani Port Authority'
    },
    {
      value: 'National Water Company (NWC)',
      ar: 'الشركة الوطنية للمياه',
      en: 'National Water Company (NWC)'
    },
    {
      value: 'Saudi Electricity Company',
      ar: 'الشركة السعودية للكهرباء',
      en: 'Saudi Electricity Company'
    },
    {
      value: 'SABIC Industrial Company',
      ar: 'شركة سابك الصناعية',
      en: 'SABIC Industrial Company'
    }
  ];

  private readonly defaultTenderState: NewTender = {

    referenceNumber: 'ETMD-2026-8841',

    titleAr:
      'مشروع إنشاء مركز الخدمات والمستودعات الصناعية - المرحلة الأولى',

    titleEn:
      'Construction of Industrial Logistics Hub & Warehouse Facility',

    masterClient:
      'Royal Commission for Jubail & Yanbu',

    clientAr:
      'الهيئة الملكية للجبيل وينبع',

    clientEn:
      'Royal Commission for Jubail & Yanbu',

    platform:
      'Royal Commission Portal',

    category:
      'Public Tender',

    location:
      'Jubail Industrial City',

    sector:
      'Infrastructure',

    scopeDescription:
      'إنشاء كود مستودعات صناعية عالية التحمل، هياكل حديدية ذات تجهيزات واسعة، وأعمال البنية التحتية المدنية.',

    estimatedValue:
      12500000,

    currency:
      'SAR',

    initialBond:
      null,

    rfpDocumentCost:
      2500,

    executionDurationMonths:
      12,

    publicationDate:
      '2026-08-01',

    siteVisitDate:
      '2026-08-08',

    inquiriesDeadline:
      '2026-08-14',

    submissionDeadline:
      '2026-08-30',

    envelopeOpeningDate:
      '2026-08-31',

    awardDate:
      '',

    responsibleManager:
      'Eng. Habib Ounis (EVP)',

    winProbability:
      90,

    riskLevel:
      'Low',

    initialStatus:
      'Draft',

    supervision:
      'Yes'
  };

  newTender: NewTender = {
    ...this.defaultTenderState
  };

  get calculatedInitialBond(): number {
    return Math.max(0, Number(this.newTender.estimatedValue) || 0) * 0.02;
  }

  setInitialStatus(status: NewTender['initialStatus']): void {
    this.newTender.initialStatus = status;
  }

  getSelectedMasterClient(): MasterClientOption | undefined {
    return this.masterClientOptions.find(
      client => client.value === this.newTender.masterClient
    );
  }

  applyMasterClientSelection(): void {
    const selectedClient = this.getSelectedMasterClient();

    if (!selectedClient) {
      return;
    }

    this.newTender = {
      ...this.newTender,
      masterClient: selectedClient.value,
      clientAr: selectedClient.ar,
      clientEn: selectedClient.en
    };
  }

  onMasterClientChange(value: string): void {
    this.newTender = {
      ...this.newTender,
      masterClient: value
    };

    if (!value) {
      return;
    }

    this.applyMasterClientSelection();
  }


  // =========================================================
  // OPEN REGISTER TENDER
  // =========================================================

  openRegisterTenderModal(): void {

    this.showRegisterTenderModal = true;
    this.isEditingTender = false;
    this.editTenderReference = null;

    this.registerTenderTab = 1;

    this.registerTenderError = '';

    this.selectedRfpFile = null;

    this.newTender = {
      ...this.defaultTenderState,
      referenceNumber: this.buildUniqueReference()
    };

    document.body.style.overflow = 'hidden';
  }

  private buildUniqueReference(prefix = 'ETMD'): string {
    const used = new Set(this.tenderRecords.map(tender => tender.reference.toUpperCase()));
    const key = `${prefix}-`.toUpperCase();
    let sequence = this.tenderRecords.reduce((max, tender) => {
      const reference = tender.reference.toUpperCase();
      if (!reference.startsWith(key)) {
        return max;
      }
      const match = reference.match(/(\d+)\s*$/);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    let candidate = '';
    do {
      sequence += 1;
      candidate = `${prefix}-${new Date().getFullYear()}-${String(sequence).padStart(4, '0')}`;
    } while (used.has(candidate));
    return candidate;
  }


  // =========================================================
  // CLOSE REGISTER TENDER
  // =========================================================

  closeRegisterTenderModal(): void {

    this.showRegisterTenderModal = false;
    this.isEditingTender = false;
    this.editTenderReference = null;

    this.registerTenderTab = 1;

    this.registerTenderError = '';

    this.selectedRfpFile = null;

    this.newTender = {
      ...this.defaultTenderState
    };

    document.body.style.overflow = '';
  }


  // =========================================================
  // TABS
  // =========================================================

  setRegisterTenderTab(tab: number): void {

    if (tab < 1 || tab > 4) {
      return;
    }

    this.registerTenderTab = tab;
  }


  nextRegisterTenderTab(): void {

    if (this.registerTenderTab < 4) {

      this.registerTenderTab++;

    }
  }


  previousRegisterTenderTab(): void {

    if (this.registerTenderTab > 1) {

      this.registerTenderTab--;

    }
  }


  // =========================================================
  // RFP FILE
  // =========================================================

  onRfpFileSelected(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    if (!input.files || input.files.length === 0) {

      this.selectedRfpFile = null;

      return;
    }

    this.selectedRfpFile = input.files[0];

    console.log(
      'RFP file selected:',
      this.selectedRfpFile.name
    );
  }


  // =========================================================
  // QUICK PREFILL - ETIMAD
  // =========================================================

  applyEtimadTemplate(): void {

    this.newTender = {

      ...this.newTender,

      referenceNumber: this.buildUniqueReference('ETMD'),

      titleAr: 'مشروع تطوير البنية التحتية والخدمات اللوجستية',

      titleEn: 'Infrastructure and Logistics Services Development Project',

      masterClient: 'Ministry of Transport & Logistics',

      clientAr: 'وزارة النقل والخدمات اللوجستية',

      clientEn: 'Ministry of Transport & Logistics',

      platform:
        'Etimad Platform',

      category: 'Public Tender',

      location: 'Riyadh - Central Region',

      sector: 'Infrastructure',

      scopeDescription: 'تنفيذ أعمال البنية التحتية والخدمات اللوجستية وفق متطلبات منصة اعتماد.'
    };
  }


  // =========================================================
  // QUICK PREFILL - ARAMCO
  // =========================================================

  applyAramcoTemplate(): void {

    this.newTender = {

      ...this.newTender,

      referenceNumber: this.buildUniqueReference('ARAMCO'),

      titleAr: 'أعمال مقاولات فرعية لمرافق أرامكو السعودية',

      titleEn: 'Saudi Aramco Facilities Subcontract Works',

      masterClient: 'Saudi Aramco Oil Company',

      clientAr: 'شركة أرامكو السعودية',

      clientEn: 'Saudi Aramco Oil Company',

      platform:
        'Saudi Aramco Portal',

      category:
        'Limited Tender',

      location: 'Ras Tanura - Eastern Province',

      sector: 'Energy & Utilities',

      scopeDescription: 'أعمال مقاولات فرعية لمرافق أرامكو السعودية، بما يشمل الإنشاء والتشغيل حسب نطاق العمل المعتمد.'
    };
  }


  // =========================================================
  // QUICK PREFILL - ROYAL COMMISSION
  // =========================================================

  applyRoyalCommissionTemplate(): void {

    this.newTender = {

      ...this.newTender,

      referenceNumber: this.buildUniqueReference('RCJY'),

      titleAr: 'مشروع تطوير البنية التحتية بمدينة الجبيل الصناعية',

      titleEn: 'Jubail Industrial City Infrastructure Development Project',

      masterClient:
        'Royal Commission for Jubail & Yanbu',

      clientAr:
        'الهيئة الملكية للجبيل وينبع',

      clientEn:
        'Royal Commission for Jubail & Yanbu',

      platform:
        'Royal Commission Portal',

      location:
        'Jubail Industrial City',

      sector:
        'Infrastructure',

      category: 'Public Tender',

      scopeDescription: 'تطوير البنية التحتية والخدمات بمدينة الجبيل الصناعية وفق متطلبات الهيئة الملكية.'
    };
  }


  // =========================================================
  // CREATE TENDER NOTICE
  // =========================================================

  viewTenderFromPipeline(tender: TenderRecord, event: Event): void {
    event.stopPropagation();
    this.openTenderQuickView(tender);
  }

  editTenderFromPipeline(tender: TenderRecord, event: Event): void {
    event.stopPropagation();
    this.isLoadingTenders = true;
    this.tendersApi.get(tender.reference).subscribe({
      next: detail => {
        this.isLoadingTenders = false;
        this.saveWorkflowDataNow();
        this.selectedWorkflowTender = tender.reference;
        this.savePreference('tenders.selected-tender', tender.reference);
        this.resetWorkflowStateToDefaults();
        this.readyWorkflowReferences.add(tender.reference);
        this.isEditingTender = true;
        this.editTenderReference = tender.reference;
        this.applyTenderDetail(detail, tender.reference);
        this.showRegisterTenderModal = true;
        this.registerTenderTab = 1;
        document.body.style.overflow = 'hidden';
      },
      error: () => {
        this.isLoadingTenders = false;
        this.tenderApiMessage = `Could not load details for ${tender.reference}.`;
      }
    });
  }

  deleteTenderFromPipeline(tender: TenderRecord, event: Event): void {
    event.stopPropagation();
    if (confirm(`Are you sure you want to delete tender ${tender.reference}? This action cannot be undone.`)) {
      this.isLoadingTenders = true;
      this.tendersApi.delete(tender.reference).subscribe({
        next: () => {
          this.isLoadingTenders = false;
          this.tenderApiMessage = `Tender ${tender.reference} deleted successfully.`;
          this.loadTendersFromApi();
        },
        error: () => {
          this.isLoadingTenders = false;
          this.tenderApiMessage = `Could not delete tender ${tender.reference}.`;
        }
      });
    }
  }

  createTenderNotice(): void {

    // Required fields validation
    if (
      !this.newTender.referenceNumber.trim() ||
      !this.newTender.titleAr.trim() ||
      !this.newTender.titleEn.trim() ||
      !this.newTender.clientAr.trim() ||
      !this.newTender.clientEn.trim()
    ) {

      alert(
        'Please complete all required tender fields.'
      );

      this.registerTenderTab = 1;

      return;
    }


    const selectedFile = this.selectedRfpFile;
    const request: TenderUpsertRequest = {
      reference: this.newTender.referenceNumber,
      title: this.newTender.titleEn,
      clientAuthority: this.newTender.clientEn || this.newTender.masterClient,
      sector: this.newTender.sector,
      status: this.newTender.initialStatus,
      currency: this.newTender.currency,
      tenderValue: Number(this.newTender.estimatedValue) || 0,
      bidBond: Number(this.calculatedInitialBond) || 0,
      formData: {
        ...this.newTender,
        initialBond: this.calculatedInitialBond
      }
    };

    this.isLoadingTenders = true;
    this.registerTenderError = '';

    const operation = this.isEditingTender && this.editTenderReference
      ? this.tendersApi.update(this.editTenderReference, request)
      : this.tendersApi.create(request);

    operation.subscribe({
      next: resultTender => {
        const reference = resultTender.reference;
        this.selectedWorkflowTender = reference;
        this.savePreference('tenders.selected-tender', reference);
        this.tenderApiMessage = `Tender ${reference} ${this.isEditingTender ? 'updated' : 'created'}.`;
        
        const finishRegistration = (): void => {
          this.isLoadingTenders = false;
          this.closeRegisterTenderModal();
          this.pipelineSearchQuery = '';
          this.selectedPipelineSector = 'All Sectors';
          this.savePipelineFilters();
          this.setWorkflowTab('pipeline');
          this.loadTendersFromApi();
        };

        if (selectedFile) {
          this.tendersApi.uploadDocument(reference, 'Tender Notice', selectedFile).subscribe({
            next: () => finishRegistration(),
            error: () => {
              this.isLoadingTenders = false;
              this.isEditingTender = true;
              this.editTenderReference = reference;
              this.registerTenderError = `Tender ${reference} was saved, but ${selectedFile.name} could not be saved. Keep this window open and submit again to retry the upload.`;
              this.tenderApiMessage = this.registerTenderError;
            }
          });
        } else {
          finishRegistration();
        }
      },
      error: (error: { status?: number; error?: { message?: string } }) => {
        this.isLoadingTenders = false;
        const fallback = error.status === 409
          ? `Tender reference ${request.reference} already exists. Use a different reference number.`
          : `Tender could not be ${this.isEditingTender ? 'updated' : 'created'}. Check the API connection and reference number.`;
        this.registerTenderError = error.error?.message ?? fallback;
        this.tenderApiMessage = this.registerTenderError;
      }
    });
  }

}