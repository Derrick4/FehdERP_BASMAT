
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Component, DoCheck, HostListener, inject, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import * as XLSX from 'xlsx';
import { ConstructionSitesApiService } from '../../core/services/construction-sites-api.service';
import { AppPreferences, AppPreferencesService } from '../../core/services/app-preferences.service';
import { TendersApiService } from '../../core/services/tenders-api.service';
import { TenderRecord } from '../../core/models/tender.model';
import {
  ConstructionInvoiceBoqLine,
  ConstructionProjectRecord,
  ConstructionScheduleActivity
} from '../../core/models/construction-sites.model';

// ======================================================
// INTERFACES
// ======================================================

interface Project {
  code: string;
  name: string;
  budget: number;
  actual: number;
  spentPercent: number;
  status: string;
}

interface Milestone {
  projectCode?: string;
  project: string;
  name: string;
  date: string;
}

interface RegistryProject {
  code: string;
  name: string;
  client: string;
  location: string;
  sector: string;
  status: 'Active' | 'At Risk' | 'Planning';
  budget: number;
  progress: number;
  manager: string;
  consultant: string;
  duration: string;
  handover: string;
}

interface DirectProjectForm {
  code: string;
  contractNumber: string;
  signingDate: string;
  contractTerms: string;
  retentionPercent: number;
  sector: string;
  status: RegistryProject['status'];
  nameAr: string;
  nameEn: string;
  clientAr: string;
  clientEn: string;
  managerAr: string;
  managerEn: string;
  consultantAr: string;
  locationAr: string;
  budget: number | null;
  actualCost: number | null;
  progress: number | null;
  retentionAmount: number | null;
  durationMonths: number | null;
  plannedStartDate: string;
  plannedEndDate: string;
  handover: string;
  scope: string;
  boqItems: ProjectBoqDraft[];
  teamMembers: ProjectTeamDraft[];
  risks: ProjectRiskDraft[];
}

interface ProjectBoqDraft {
  code: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

interface ProjectTeamDraft {
  name: string;
  role: string;
  phone: string;
  email: string;
}

interface ProjectRiskDraft {
  title: string;
  impact: string;
  mitigation: string;
  category?: string;
  probability?: string;
}

interface TenderForConversion {
  reference: string;
  title: string;
  client: string;
  sector: string;
  location: string;
  budget: number;
  status: string;
}

interface TeamMember {
  name: string;
  role: string;
  phone: string;
  email?: string;
}

interface Contract {
  reference: string;
  signingDate: string;
  value: number;
  terms: string;
  retention: number;
  retentionAmount: number;
}

interface BOQItem {
  code: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

interface BoqSpecialty {
  label: string;
  description: string;
}

interface ProjectDocument {
  reference: string;
  type: string;
  subject: string;
  sender: string;
  recipient: string;
  date: string;
  status: string;
}

interface Risk {
  level: string;
  title: string;
  description: string;
  owner: string;
  status: string;
  category?: string;
  probability?: string;
  mitigation?: string;
}

interface ChangeOrder {
  reference: string;
  requestDate: string;
  title: string;
  amount: number;
  extensionDays: number;
}

interface SitePhoto {
  title: string;
  url: string;
}

interface Invoice {
  reference: string;
  type: 'Client' | 'Subcontractor';
  party: string;
  submissionDate: string;
  dueDate: string;
  gross: number;
  deductions: number;
  net: number;
  status: 'Approved' | 'Paid' | 'Draft';
  period?: string;
  vat?: number;
  paymentTermsDays?: number;
  advanceRecoveryRate?: number;
  retentionRate?: number;
  penalties?: number;
  vatRate?: number;
  boqLines?: InvoiceBoqLine[];
}

interface InvoiceBoqLine {
  code: string;
  description: string;
  unit: string;
  unitPrice: number;
  previousQuantity: number;
  currentQuantity: number;
}

interface DailyWorkforceGroup {
  role: string;
  count: number;
}

interface DailyEquipment {
  name: string;
  hours: number;
  status: 'Operational' | 'Maintenance';
}

interface DailyMaterial {
  name: string;
  quantity: string;
  supplier: string;
  status: 'Passed' | 'Pending';
}

interface ExecutedWorkItem {
  description: string;
  zone: string;
  quantity: string;
  progress: number;
}

interface Material {
  reference: string;
  name: string;
  supplier: string;
  status: string;
}

interface Subcontractor {
  name: string;
  trade: string;
  value: number;
  progress: number;
  status: string;
}

interface Observation {
  reference: string;
  category: string;
  details: string;
  severity: string;
  status: string;
}

interface SnagItem {
  reference: string;
  description: string;
  location: string;
  responsibleParty: string;
  status: string;
}

interface HandoverCertificate {
  type: string;
  reference: string;
  notes: string;
}

interface ScheduleActivity {
  code: string;
  name: string;
  titleArabic?: string;
  startDate: string;
  endDate: string;
  actualStartDate?: string;
  actualEndDate?: string;
  duration: number;
  dependency: string;
  assignee: string;
  assigneeArabic?: string;
  roleTitle?: string;
  weight: number;
  progress: number;
  status: 'Completed' | 'At Risk' | 'On Track';
  critical: boolean;
}

interface SchedulePhase {
  code: string;
  name: string;
  weight: number;
  progress: number;
  activities: ScheduleActivity[];
}

interface DailyReport {
  reference: string;
  date: string;
  project: string;
  preparedBy: string;
  temperature: number;
  windSpeed: number;
  weather: string;
  workforce: number;
  workforceBreakdown: DailyWorkforceGroup[];
  equipment: DailyEquipment[];
  materials: DailyMaterial[];
  executedWorks: ExecutedWorkItem[];
  consultantNote: string;
  nextDayPlan: string;
}

type MainTab = 'dashboard' | 'registry' | 'schedule' | 'reports';

type ProjectDetailTab =
  | 'contract'
  | 'overview'
  | 'scope'
  | 'risks'
  | 'documents'
  | 'financial'
  | 'materials'
  | 'quality'
  | 'closure';

// ======================================================
// COMPONENT
// ======================================================

@Component({
  selector: 'app-construction-sites',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './construction-sites.component.html',
  styleUrl: './construction-sites.component.scss'
})
export class ConstructionSitesComponent implements OnInit, DoCheck, OnDestroy {

  readonly Math = Math;
  private readonly projectsApi = inject(ConstructionSitesApiService);
  private readonly appPreferencesService = inject(AppPreferencesService);
  private readonly tendersApi = inject(TendersApiService);
  private readonly router = inject(Router);
  private readonly projectRecords = new Map<string, ConstructionProjectRecord>();
  workspaceReady = false;
  private applyingDatabaseState = false;
  private applyingPreferences = false;
  private appPreferences: AppPreferences = {};
  private saveInFlight = false;
  private saveQueued = false;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private lastSavedSnapshot = '';
  private lastAttemptedSnapshot = '';
  private retryDeleteCode: string | null = null;
  retryingDelete = false;
  persistenceMessage = '';
  persistenceFailed = false;
  ngOnInit(): void {
    const enteredFromMainMenu = this.router.getCurrentNavigation()?.extras.state?.['mainMenuEntry'] === true;
    this.appPreferencesService.load().subscribe({
      next: preferences => {
        this.appPreferences = preferences;
        if (!enteredFromMainMenu) this.restoreWorkspaceNavigation(preferences);
        this.loadCriticalPathPreference();
      },
      error: () => {}
    });
    this.loadAwardedTenders();
    this.loadProjectsFromDatabase();
  }

  private restoreWorkspaceNavigation(preferences: AppPreferences): void {
    this.applyingPreferences = true;
    try {
      const activeTab = preferences['construction-sites.active-tab'];
      const projectTab = preferences['construction-sites.project-tab'];
      const projectCode = preferences['construction-sites.selected-project'];

      if (activeTab && ['dashboard', 'registry', 'schedule', 'reports'].includes(activeTab)) {
        this.activeTab = activeTab as MainTab;
      }
      if (projectTab && [
        'contract', 'overview', 'scope', 'risks', 'documents',
        'financial', 'materials', 'quality', 'closure'
      ].includes(projectTab)) {
        this.activeProjectTab = projectTab as ProjectDetailTab;
      }
      if (projectCode && this.registryProjects.some(project => project.code === projectCode)) {
        this.selectedProjectIdValue = projectCode;
      }
    } finally {
      this.applyingPreferences = false;
    }
  }

  retryDatabaseLoad(): void {
    this.loadProjectsFromDatabase();
  }

  private loadProjectsFromDatabase(): void {
    this.workspaceReady = false;
    this.persistenceFailed = false;
    this.persistenceMessage = 'Loading project data from PostgreSQL…';
    this.projectsApi.listProjects().subscribe({
      next: records => {
        this.applyingDatabaseState = true;
        try {
          if (records.length) {
            this.projectRecords.clear();
            records.forEach(record => this.projectRecords.set(record.code, record));
            this.registryProjects = records.map(record => this.toRegistryProject(record));
            this.projects = records.map(record => this.toDashboardProject(record));
            this.milestones = records.flatMap(record =>
              (record.milestones ?? []).map(milestone => ({
                projectCode: record.code,
                project: record.name,
                name: milestone.name,
                date: milestone.date
              }))
            );
            if (!this.projectRecords.has(this.selectedProjectId)) {
              this.selectedProjectId = records[0].code;
            }

            this.applyProjectRecord(this.projectRecords.get(this.selectedProjectId)!);
          }
        } finally {
          this.applyingDatabaseState = false;
        }
        this.loadCriticalPathPreference();
        this.workspaceReady = true;
        if (records.length) {
          this.lastSavedSnapshot = this.serializeDatabaseState();
          this.persistenceMessage = '';
        } else {
          this.lastSavedSnapshot = '';
          this.persistenceMessage = 'Initializing the project data in PostgreSQL…';
          this.persistDatabaseState();
        }
      },
      error: (error: HttpErrorResponse) => {
        this.persistenceFailed = true;
        this.persistenceMessage = this.getProjectLoadErrorMessage(error);
      }
    });
  }

  private getProjectLoadErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'Could not reach the ERP server. Check that the backend is running, then retry.';
    }
    if (error.status === 401) {
      return 'Your session has expired. Sign in again to load projects.';
    }
    if (error.status === 403) {
      return 'You do not have permission to load projects.';
    }
    if (error.status >= 500) {
      return 'The server failed while loading projects. Check the backend and database logs, then retry.';
    }
    return `Projects could not be loaded (HTTP ${error.status}). Check the server response, then retry.`;
  }

  private loadAwardedTenders(): void {
    this.tendersApi.list().subscribe({
      next: records => {
        this.availableTenders = records
          .filter(record => ['won', 'won/awarded'].includes(record.status.trim().toLowerCase()))
          .map(record => this.toConversionTender(record));
        if (!this.availableTenders.some(tender => tender.reference === this.selectedTenderReference)) {
          this.selectedTenderReference = this.availableTenders[0]?.reference ?? '';
        }
      },
      error: () => {
        this.projectFormError = 'Awarded tenders could not be loaded from PostgreSQL.';
      }
    });
  }

  private toConversionTender(tender: TenderRecord): TenderForConversion {
    return {
      reference: tender.reference,
      title: tender.title,
      client: tender.clientAuthority,
      sector: tender.sector,
      location: '',
      budget: Number(tender.tenderValue),
      status: tender.status
    };
  }

  ngDoCheck(): void {
    if (!this.workspaceReady || this.applyingDatabaseState) {
      return;
    }
    const snapshot = this.serializeDatabaseState();
    if (snapshot !== this.lastSavedSnapshot && snapshot !== this.lastAttemptedSnapshot) {
      this.queueDatabaseSave();
    }
  }

  ngOnDestroy(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    if (this.workspaceReady && this.serializeDatabaseState() !== this.lastSavedSnapshot) {
      this.persistDatabaseState();
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  confirmPendingDatabaseSave(event: BeforeUnloadEvent): void {
    if (!this.workspaceReady) {
      return;
    }
    const hasPendingChanges = this.saveInFlight || !!this.saveTimer ||
      this.persistenceFailed || this.serializeDatabaseState() !== this.lastSavedSnapshot;
    if (hasPendingChanges) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  retryDatabaseSave(): void {
    if (!this.workspaceReady) {
      return;
    }
    this.retryDeleteCode = null;
    this.retryingDelete = false;
    this.lastAttemptedSnapshot = '';
    this.persistDatabaseState();
  }

  get canDeleteSelectedProject(): boolean {
    return this.workspaceReady && this.registryProjects.length > 1 &&
      !this.persistenceFailed && !this.saveInFlight && !this.saveTimer &&
      this.serializeDatabaseState() === this.lastSavedSnapshot;
  }

  deleteSelectedProject(): void {
    const project = this.registryProjects.find(item => item.code === this.selectedProjectId);
    if (!project || this.registryProjects.length <= 1) {
      this.persistenceMessage = 'At least one construction project must remain in the registry.';
      return;
    }
    if (!this.canDeleteSelectedProject) {
      this.persistenceMessage = 'Wait for pending project changes to save before deleting this project.';
      return;
    }
    if (!window.confirm(`Permanently delete project ${project.code} and its related records?`)) {
      return;
    }
    this.retryDeleteCode = project.code;
    this.retryingDelete = true;
    this.performProjectDelete(project.code);
  }

  retryDatabaseOperation(): void {
    if (this.retryingDelete) {
      this.retryDatabaseDelete();
    } else {
      this.retryDatabaseSave();
    }
  }

  retryDatabaseDelete(): void {
    if (this.retryDeleteCode) {
      this.performProjectDelete(this.retryDeleteCode);
    }
  }

  private performProjectDelete(code: string): void {
    this.projectsApi.deleteProject(code).subscribe({
      next: () => {
        this.registryProjects = this.registryProjects.filter(project => project.code !== code);
        this.projects = this.projects.filter(project => project.code !== code);
        this.projectRecords.delete(code);
        this.milestones = this.milestones.filter(item => item.projectCode !== code);
        if (this.selectedProjectId === code) {
          this.selectedProjectId = this.registryProjects[0].code;
        }
        this.retryDeleteCode = null;
        this.retryingDelete = false;
        this.persistenceFailed = false;
        this.lastSavedSnapshot = this.serializeDatabaseState();
        this.lastAttemptedSnapshot = this.lastSavedSnapshot;
        this.persistenceMessage = `Project ${code} and its related records were deleted from PostgreSQL.`;
      },
      error: () => {
        this.persistenceFailed = true;
        this.persistenceMessage = `Project ${code} could not be deleted from PostgreSQL. Retry when the server connection is restored.`;
      }
    });
  }

  private queueDatabaseSave(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => this.persistDatabaseState(), 500);
  }

  private persistDatabaseState(): void {
    if (!this.workspaceReady) {
      return;
    }
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
    }
    if (this.saveInFlight) {
      this.saveQueued = true;
      return;
    }
    const snapshot = this.serializeDatabaseState();
    if (snapshot === this.lastSavedSnapshot) {
      return;
    }
    const records = this.toDatabaseRecords();
    this.saveInFlight = true;
    this.lastAttemptedSnapshot = snapshot;
    this.persistenceMessage = 'Saving project data to PostgreSQL…';
    this.projectsApi.saveProjects(records).subscribe({
      next: savedRecords => {
        savedRecords.forEach(record => this.projectRecords.set(record.code, record));
        this.lastSavedSnapshot = snapshot;
        this.persistenceFailed = false;
        this.persistenceMessage = 'Project changes saved to PostgreSQL.';
      },
      error: () => {
        this.persistenceFailed = true;
        this.saveInFlight = false;
        this.saveQueued = false;
        this.persistenceMessage = 'Project changes could not be saved to PostgreSQL. Check the server connection and retry.';
      },
      complete: () => {
        this.saveInFlight = false;
        if (this.saveQueued || this.serializeDatabaseState() !== this.lastSavedSnapshot) {
          this.saveQueued = false;
          this.queueDatabaseSave();
        }
      }
    });
  }

  private serializeDatabaseState(): string {
    return JSON.stringify(this.toDatabaseRecords().map(record => ({
      ...record,
      version: undefined
    })));
  }

  private toDatabaseRecords(): ConstructionProjectRecord[] {
    return this.registryProjects.map(project => {
      const current = project.code === this.selectedProjectId
        ? this.createSelectedProjectRecord(project)
        : this.projectRecords.get(project.code);
      return current ?? this.createEmptyProjectRecord(project);
    });
  }

  private createEmptyProjectRecord(project: RegistryProject): ConstructionProjectRecord {
    return this.createSelectedProjectRecord(project, true);
  }

  private createSelectedProjectRecord(
    project: RegistryProject,
    emptyDetail = false
  ): ConstructionProjectRecord {
    const dashboard = this.projects.find(item => item.code === project.code);
    const prior = this.projectRecords.get(project.code);
    const scheduleActivities: ConstructionScheduleActivity[] = emptyDetail ? [] :
      this.schedulePhases.flatMap(phase => phase.activities.map(activity => ({
        phaseCode: phase.code,
        phaseName: phase.name,
        phaseWeight: phase.weight,
        phaseProgress: phase.progress,
        code: activity.code,
        name: activity.name,
        titleArabic: activity.titleArabic ?? '',
        startDate: activity.startDate,
        endDate: activity.endDate,
        actualStartDate: activity.actualStartDate ?? '',
        actualEndDate: activity.actualEndDate ?? '',
        duration: activity.duration,
        dependency: activity.dependency,
        assignee: activity.assignee,
        assigneeArabic: activity.assigneeArabic ?? '',
        roleTitle: activity.roleTitle ?? '',
        weight: activity.weight,
        progress: activity.progress,
        status: activity.status,
        critical: activity.critical
      })));
    const report = emptyDetail ? null : this.report;
    return {
      code: project.code,
      version: prior?.version ?? null,
      originTenderReference: prior?.originTenderReference ?? null,
      name: project.name,
      nameArabic: prior?.nameArabic ?? '',
      client: project.client,
      clientArabic: prior?.clientArabic ?? '',
      location: project.location,
      sector: project.sector,
      status: project.status,
      budget: project.budget,
      actualCost: Number(dashboard?.actual ?? 0) * 1_000_000,
      progress: project.progress,
      manager: project.manager,
      managerArabic: prior?.managerArabic ?? '',
      consultant: project.consultant,
      duration: project.duration,
      plannedStartDate: prior?.plannedStartDate ?? '',
      handover: project.handover,
      contractReference: emptyDetail ? '' : this.contract.reference,
      contractSigningDate: emptyDetail ? '' : this.contract.signingDate,
      contractTerms: emptyDetail ? '' : this.contract.terms,
      retentionPercent: emptyDetail ? 0 : this.contract.retention,
      retentionAmount: emptyDetail ? 0 : this.contract.retentionAmount,
      scopeDescription: emptyDetail ? '' : this.scopeDescription,
      scopeArabicDescription: emptyDetail ? '' : this.scopeArabicDescription,
      reportReference: report?.reference ?? '',
      reportDate: report?.date ?? '',
      reportProject: report?.project ?? '',
      reportPreparedBy: report?.preparedBy ?? '',
      reportTemperature: report?.temperature ?? 0,
      reportWindSpeed: report?.windSpeed ?? 0,
      reportWeather: report?.weather ?? '',
      reportWorkforce: report?.workforce ?? 0,
      reportConsultantNote: report?.consultantNote ?? '',
      reportNextDayPlan: report?.nextDayPlan ?? '',
      reportStatus: emptyDetail ? 'Submitted' : this.reportStatus,
      weightedScheduleProgress: emptyDetail ? 0 : this.weightedScheduleProgress,
      milestones: this.milestones.filter(item =>
        item.projectCode === project.code ||
        (!item.projectCode && item.project === project.name)
      ).map(item => ({
        name: item.name, date: item.date
      })),
      teamMembers: emptyDetail ? [] : this.teamMembers.map(member => ({
        name: member.name, role: member.role, phone: member.phone, email: member.email ?? ''
      })),
      boqItems: emptyDetail ? [] : this.boqItems.map(item => ({
        code: item.code, description: item.description, unit: item.unit,
        quantity: item.quantity, unitPrice: item.unitPrice
      })),
      risks: emptyDetail ? [] : this.risks.map(risk => ({
        level: risk.level, title: risk.title, description: risk.description, owner: risk.owner,
        status: risk.status, category: risk.category ?? '', probability: risk.probability ?? '',
        mitigation: risk.mitigation ?? ''
      })),
      changeOrders: emptyDetail ? [] : this.changeOrders,
      documents: emptyDetail ? [] : this.documents,
      sitePhotos: emptyDetail ? [] : this.sitePhotos,
      invoices: emptyDetail ? [] : this.invoices.map(invoice => ({
        ...invoice,
        period: invoice.period ?? '',
        vat: invoice.vat ?? 0,
        paymentTermsDays: invoice.paymentTermsDays ?? 0,
        advanceRecoveryRate: invoice.advanceRecoveryRate ?? 0,
        retentionRate: invoice.retentionRate ?? 0,
        penalties: invoice.penalties ?? 0,
        vatRate: invoice.vatRate ?? 0
      })),
      invoiceBoqLines: emptyDetail ? [] : this.invoices.flatMap(invoice =>
        this.toInvoiceBoqRecords(invoice)
      ),
      materials: emptyDetail ? [] : this.materials,
      subcontractors: emptyDetail ? [] : this.subcontractors.map(item => ({
        ...item, value: item.value, progress: item.progress
      })),
      observations: emptyDetail ? [] : this.observations,
      snagItems: emptyDetail ? [] : this.snagItems,
      handoverCertificates: emptyDetail ? [] : this.handoverCertificates,
      scheduleActivities,
      reportWorkforceBreakdown: report?.workforceBreakdown ?? [],
      reportEquipment: report?.equipment ?? [],
      reportMaterials: report?.materials ?? [],
      reportExecutedWorks: report?.executedWorks ?? []
    };
  }

  private toRegistryProject(record: ConstructionProjectRecord): RegistryProject {
    return {
      code: record.code,
      name: record.name,
      client: record.client,
      location: record.location,
      sector: record.sector,
      status: record.status as RegistryProject['status'],
      budget: Number(record.budget),
      progress: Number(record.progress),
      manager: record.manager,
      consultant: record.consultant,
      duration: record.duration,
      handover: record.handover
    };
  }

  private toDashboardProject(record: ConstructionProjectRecord): Project {
    const budget = Number(record.budget) / 1_000_000;
    const actual = Number(record.actualCost) / 1_000_000;
    const overBudget = Number(record.budget) > 0 && Number(record.actualCost) > Number(record.budget);
    return {
      code: record.code,
      name: record.name,
      budget,
      actual,
      spentPercent: budget > 0 ? Math.min(100, Math.round(actual / budget * 100)) : 0,
      status: overBudget ? 'Over budget!' : record.status === 'Planning' ? 'Planning' : 'On Track'
    };
  }

  private applyProjectRecord(record: ConstructionProjectRecord): void {
    this.contract = {
      reference: record.contractReference,
      signingDate: record.contractSigningDate,
      value: Number(record.budget),
      terms: record.contractTerms,
      retention: Number(record.retentionPercent),
      retentionAmount: Number(record.retentionAmount)
    };
    this.scopeDescription = record.scopeDescription;
    this.scopeArabicDescription = record.scopeArabicDescription;
    this.teamMembers = record.teamMembers ?? [];
    this.boqItems = (record.boqItems ?? []).map(item => ({
      ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice)
    }));
    this.risks = record.risks ?? [];
    this.changeOrders = (record.changeOrders ?? []).map(item => ({
      ...item, amount: Number(item.amount)
    }));
    this.documents = record.documents ?? [];
    this.sitePhotos = record.sitePhotos ?? [];
    this.invoices = (record.invoices ?? []).map(invoice => ({
      ...invoice,
      gross: Number(invoice.gross),
      deductions: Number(invoice.deductions),
      net: Number(invoice.net),
      vat: Number(invoice.vat),
      advanceRecoveryRate: Number(invoice.advanceRecoveryRate ?? 0),
      retentionRate: Number(invoice.retentionRate ?? 0),
      penalties: Number(invoice.penalties ?? 0),
      vatRate: Number(invoice.vatRate ?? 0),
      boqLines: (record.invoiceBoqLines ?? [])
        .filter(line => line.invoiceReference === invoice.reference)
        .map(line => ({
          code: line.code,
          description: line.description,
          unit: line.unit,
          unitPrice: Number(line.unitPrice),
          previousQuantity: Number(line.previousQuantity),
          currentQuantity: Number(line.currentQuantity)
        }))
    })) as Invoice[];
    this.materials = record.materials ?? [];
    this.subcontractors = (record.subcontractors ?? []).map(item => ({
      ...item, value: Number(item.value), progress: Number(item.progress)
    }));
    this.observations = record.observations ?? [];
    this.snagItems = record.snagItems ?? [];
    this.handoverCertificates = record.handoverCertificates ?? [];
    const phases = new Map<string, SchedulePhase>();
    for (const activity of record.scheduleActivities ?? []) {
      let phase = phases.get(activity.phaseCode);
      if (!phase) {
        phase = {
          code: activity.phaseCode,
          name: activity.phaseName,
          weight: Number(activity.phaseWeight),
          progress: Number(activity.phaseProgress),
          activities: []
        };
        phases.set(activity.phaseCode, phase);
      }
      phase.activities.push({
        code: activity.code,
        name: activity.name,
        titleArabic: activity.titleArabic || undefined,
        startDate: activity.startDate,
        endDate: activity.endDate,
        actualStartDate: activity.actualStartDate || undefined,
        actualEndDate: activity.actualEndDate || undefined,
        duration: activity.duration,
        dependency: activity.dependency,
        assignee: activity.assignee,
        assigneeArabic: activity.assigneeArabic || undefined,
        roleTitle: activity.roleTitle || undefined,
        weight: Number(activity.weight),
        progress: Number(activity.progress),
        status: activity.status as ScheduleActivity['status'],
        critical: activity.critical
      });
    }
    this.schedulePhases = [...phases.values()];
    this.weightedScheduleProgress = Number(record.weightedScheduleProgress);
    this.report = {
      reference: record.reportReference,
      date: record.reportDate,
      project: record.reportProject,
      preparedBy: record.reportPreparedBy,
      temperature: record.reportTemperature,
      windSpeed: record.reportWindSpeed,
      weather: record.reportWeather,
      workforce: record.reportWorkforce,
      workforceBreakdown: record.reportWorkforceBreakdown ?? [],
      equipment: (record.reportEquipment ?? []).map(item => ({
        ...item, hours: Number(item.hours)
      })),
      materials: record.reportMaterials ?? [],
      executedWorks: (record.reportExecutedWorks ?? []).map(item => ({
        ...item, progress: Number(item.progress)
      })),
      consultantNote: record.reportConsultantNote,
      nextDayPlan: record.reportNextDayPlan
    };
    this.reportStatus = record.reportStatus;
  }

  // ====================================================
  // MAIN NAVIGATION
  // ====================================================

  activeTab: MainTab = 'dashboard';

  activeProjectTab: ProjectDetailTab = 'contract';
  isProjectModalOpen = false;
  isTenderModalOpen = false;
  isDocumentModalOpen = false;
  isScopeModalOpen = false;
  isBoqModalOpen = false;
  isRiskModalOpen = false;
  isChangeOrderModalOpen = false;
  isPhotoModalOpen = false;
  isMaterialModalOpen = false;
  isSubcontractorModalOpen = false;
  isObservationModalOpen = false;
  isSnagModalOpen = false;
  isHandoverCertificateModalOpen = false;
  isScheduleActivityAddOpen = false;
  isScheduleActivityEditOpen = false;
  isInvoiceWizardOpen = false;
  editingScheduleActivity: ScheduleActivity | null = null;
  editingBoqItem: BOQItem | null = null;
  editingRisk: Risk | null = null;
  editingChangeOrder: ChangeOrder | null = null;
  editingDocument: ProjectDocument | null = null;
  editingPhoto: SitePhoto | null = null;
  editingMaterial: Material | null = null;
  editingSubcontractor: Subcontractor | null = null;
  editingObservation: Observation | null = null;
  editingSnagItem: SnagItem | null = null;
  editingHandoverCertificate: HandoverCertificate | null = null;
  editingProjectBoqLineIndex = -1;
  editingProjectTeamMemberIndex = -1;
  editingProjectRiskIndex = -1;
  scheduleActivityAddForm = {
    phaseCode: 'PH-100',
    code: '1.3',
    weight: 5,
    name: '',
    startDate: '2026-09-01',
    endDate: '2026-10-01'
  };
  scheduleActivityAddError = '';
  scheduleActivityEditForm: {
    phaseCode: string;
    code: string;
    titleArabic: string;
    name: string;
    status: ScheduleActivity['status'];
    startDate: string;
    endDate: string;
    actualStartDate: string;
    actualEndDate: string;
    progress: number;
    weight: number;
    critical: boolean;
    assigneeArabic: string;
    assignee: string;
    roleTitle: string;
  } = this.createDefaultScheduleActivityEditForm();
  scheduleActivityEditError = '';
  isEditingProject = false;
  editingProjectCode: string | null = null;
  projectFormTab = 0;
  selectedTenderReference = 'TND-2025-011';
  projectFormError = '';
  documentFormError = '';
  scopeFormError = '';
  boqFormError = '';
  riskFormError = '';
  changeOrderFormError = '';
  photoFormError = '';
  materialFormError = '';
  subcontractorFormError = '';
  observationFormError = '';
  snagFormError = '';
  handoverCertificateFormError = '';
  invoiceWizardStep = 0;
  invoiceWizardError = '';
  invoiceForm = this.createDefaultInvoiceForm();

  readonly invoiceWizardSteps = [
    'Contract & Info',
    'BOQ & Quantities',
    'Deductions & Tax',
    'Review & Submit'
  ];

  private createDefaultInvoiceForm(): {
    type: Invoice['type'];
    projectCode: string;
    reference: string;
    party: string;
    period: string;
    submissionDate: string;
    paymentTerms: number;
    advanceRecoveryRate: number;
    retentionRate: number;
    penalties: number;
    vatRate: number;
    boqLines: InvoiceBoqLine[];
  } {
    const currentProject = this.registryProjects?.find(
      project => project.code === this.selectedProjectId
    ) ?? this.registryProjects?.[0];
    return {
      type: 'Client',
      projectCode: currentProject?.code ?? 'PRJ-101',
      reference: `IPC-CLN-${String(535 + (this.invoices?.length ?? 0) - 4).padStart(3, '0')}`,
      party: currentProject?.client ?? 'بسمات العقارية',
      period: 'أغسطس ٢٠٢٦',
      submissionDate: new Date().toISOString().slice(0, 10),
      paymentTerms: 30,
      advanceRecoveryRate: 10,
      retentionRate: 5,
      penalties: 0,
      vatRate: 15,
      boqLines: [{
        code: '1.01',
        description: 'هيكل الخرسانة والأسقف العلوية',
        unit: 'متر مكعب',
        unitPrice: 1200,
        previousQuantity: 1000,
        currentQuantity: 500
      }]
    };
  }

  documentForm = this.createDefaultDocumentForm();
  scopeForm = { arabic: '', english: '' };
  boqForm = this.createDefaultBoqForm();
  riskForm = this.createDefaultRiskForm();
  changeOrderForm = this.createDefaultChangeOrderForm();
  photoForm: SitePhoto = { title: '', url: '' };
  materialForm = this.createDefaultMaterialForm();
  subcontractorForm = this.createDefaultSubcontractorForm();
  observationForm = this.createDefaultObservationForm();
  snagForm = this.createDefaultSnagForm();
  handoverCertificateForm = this.createDefaultHandoverCertificateForm();
  readonly approvedSuppliers = ['Saudi Readymix', 'SABIC', 'Al Yamama Cement'];
  readonly subcontractorCompanies = ['Al Bawani', 'Nesma & Partners', 'Alfanar'];
  readonly subcontractorSpecialties = [
    'Civil & Concrete',
    'Electrical & MEP',
    'Steel & Rebar',
    'Finishing Works'
  ];
  readonly observationCategories = ['جودة (Quality)', 'سلامة (Safety)'];
  readonly observationSeverities = ['High (عالي)', 'Medium (متوسط)', 'Low (منخفض)'];
  readonly handoverCertificateTypes = [
    'شهادة استلام ابتدائي',
    'شهادة استلام نهائي',
    'شهادة إخلاء طرف'
  ];
  selectedBoqSpecialty = '';
  readonly boqUnits = ['Item', 'm³', 'm²', 'm', 'kg', 'Ton', 'Day', 'Lump Sum'];
  readonly boqSpecialties: BoqSpecialty[] = [
    { label: 'Site preparation and mobilization', description: 'أعمال التجهيزات والموقع العام' },
    { label: 'Excavation and concrete foundations', description: 'أعمال الحفريات والأساسات الخرسانية' },
    { label: 'Structural frame and slabs', description: 'الهيكل الإنشائي والأعمدة والأسقف' },
    { label: 'Mechanical, electrical and plumbing', description: 'الأعمال الميكانيكية والكهربائية والصحية' },
    { label: 'Finishes and architectural works', description: 'أعمال التشطيبات والأعمال المعمارية' }
  ];

  readonly projectFormTabs = [
    '1. Basic & Location',
    '2. Contract & Budget',
    '3. Scope & BOQ',
    '4. Project Team',
    '5. Risk Register'
  ];

  projectForm: DirectProjectForm = this.createDefaultProjectForm();

  availableTenders: TenderForConversion[] = [
    {
      reference: 'TND-2025-011',
      title: 'IT Infrastructure Tender',
      client: 'Ministry of Housing',
      sector: 'Infrastructure',
      location: 'Riyadh',
      budget: 500000,
      status: 'Submitted'
    }
  ];

  get selectedTender(): TenderForConversion | undefined {
    return this.availableTenders.find(
      tender => tender.reference === this.selectedTenderReference
    ) ?? this.availableTenders[0];
  }

  private createDefaultProjectForm(): DirectProjectForm {
    const sequence = this.registryProjects?.length
      ? 107 + this.registryProjects.length - 5
      : 107;

    return {
      code: `PRJ-2026-${sequence}`,
      contractNumber: `CNT-PRJ-2026-${sequence}`,
      signingDate: new Date().toISOString().slice(0, 10),
      contractTerms: 'Lump Sum',
      retentionPercent: 5,
      sector: 'Commercial',
      status: 'Active',
      nameAr: '',
      nameEn: '',
      clientAr: '',
      clientEn: '',
      managerAr: 'م. فهد العتيبي',
      managerEn: 'Eng. Fahad Al-Otaibi',
      consultantAr: 'الشركة العربية للاستشارات الهندسية',
      locationAr: 'الرياض',
      budget: 5000000,
      actualCost: 0,
      progress: 0,
      retentionAmount: 250000,
      durationMonths: 16,
      plannedStartDate: '2026-09-01',
      plannedEndDate: '2027-12-31',
      handover: '2027-12-31',
      scope: 'تنفيذ جميع الأعمال الإنشائية والمعمارية وفق المخططات والمواصفات الفنية المعتمدة.',
      boqItems: [
        {
          code: '1.0',
          description: 'أعمال التجهيزات والموقع العام',
          quantity: 1,
          unitPrice: 250000
        },
        {
          code: '2.0',
          description: 'أعمال الحفريات والأساسات الخرسانية',
          quantity: 1500,
          unitPrice: 900
        },
        {
          code: '3.0',
          description: 'الهيكل الإنشائي والأعمدة والأسقف',
          quantity: 2200,
          unitPrice: 1100
        }
      ],
      teamMembers: [
        {
          name: 'م. فهد العتيبي',
          role: 'مدير المشروع',
          phone: '+966 50 123 4567',
          email: 'fahad@company.sa'
        },
        {
          name: 'م. طارق الجميل',
          role: 'مهندس الموقع الرئيسي',
          phone: '+966 54 987 6543',
          email: 'tariq@company.sa'
        }
      ],
      risks: [
        {
          title: 'تأخير في توريد بعض المواد الأساسية',
          impact: 'Medium',
          mitigation: 'الطلب المسبق والتعاقد مع موردين بدلاء'
        }
      ]
    };
  }

  private createDefaultDocumentForm(): Omit<ProjectDocument, 'date' | 'status'> {
    return {
      reference: `DOC-2026-${608 + (this.documents?.length ?? 0)}`,
      type: 'صادر إلى المشروع (Incoming)',
      subject: '',
      sender: 'الاستشاري المشرف',
      recipient: 'مدير المشروع'
    };
  }

  private createDefaultBoqForm(): Omit<BOQItem, 'quantity' | 'unitPrice'> & {
    quantity: number | null;
    unitPrice: number | null;
  } {
    return {
      code: '',
      description: '',
      unit: '',
      quantity: 100,
      unitPrice: 500
    };
  }

  private createDefaultRiskForm(): {
    title: string;
    category: string;
    probability: string;
    impact: string;
    mitigation: string;
  } {
    return {
      title: '',
      category: 'فني (Technical)',
      probability: 'متوسطة (Medium)',
      impact: 'عالي (High)',
      mitigation: ''
    };
  }

  private createDefaultChangeOrderForm(): ChangeOrder {
    return {
      reference: `CO-${475 + (this.changeOrders?.length ?? 0)}`,
      requestDate: new Date().toISOString().slice(0, 10),
      title: '',
      amount: 150000,
      extensionDays: 14
    };
  }

  selectProjectClient(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const clients: Record<string, { ar: string; en: string }> = {
      basmat: { ar: 'بسمات العقارية', en: 'Basmat Real Estate' },
      housing: { ar: 'وزارة الإسكان', en: 'Ministry of Housing' }
    };

    if (clients[value]) {
      this.projectForm.clientAr = clients[value].ar;
      this.projectForm.clientEn = clients[value].en;
    }
  }

  selectProjectManager(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const managers: Record<string, { ar: string; en: string }> = {
      fahad: { ar: 'م. فهد العتيبي', en: 'Eng. Fahad Al-Otaibi' },
      tariq: { ar: 'م. طارق الجميل', en: 'Eng. Tariq Al-Jameel' },
      sara: { ar: 'م. سارة الحسن', en: 'Eng. Sara Al-Hassan' }
    };

    if (managers[value]) {
      this.projectForm.managerAr = managers[value].ar;
      this.projectForm.managerEn = managers[value].en;
    }
  }

  selectProjectConsultant(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const consultants: Record<string, string> = {
      arabic: 'الشركة العربية للاستشارات الهندسية',
      dar: 'Dar Al-Handasah'
    };

    if (consultants[value]) {
      this.projectForm.consultantAr = consultants[value];
    }
  }

  selectProjectLocation(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const locations: Record<string, string> = {
      riyadh: 'الرياض',
      jeddah: 'جدة',
      dammam: 'الدمام'
    };

    if (locations[value]) {
      this.projectForm.locationAr = locations[value];
    }
  }

  addBoqLine(): void {
    const nextItemNumber = this.projectForm.boqItems.length + 1;
    this.projectForm.boqItems.push({
      code: `${nextItemNumber}.0`,
      description: '',
      quantity: 0,
      unitPrice: 0
    });
    this.editingProjectBoqLineIndex = this.projectForm.boqItems.length - 1;
  }

  editProjectBoqLine(index: number): void {
    this.editingProjectBoqLineIndex = index;
  }

  removeBoqLine(index: number): void {
    this.projectForm.boqItems.splice(index, 1);
    this.editingProjectBoqLineIndex = -1;
  }

  addProjectTeamMember(): void {
    this.projectForm.teamMembers.push({
      name: '',
      role: '',
      phone: '',
      email: ''
    });
    this.editingProjectTeamMemberIndex = this.projectForm.teamMembers.length - 1;
  }

  editProjectTeamMember(index: number): void {
    this.editingProjectTeamMemberIndex = index;
  }

  removeProjectTeamMember(index: number): void {
    this.projectForm.teamMembers.splice(index, 1);
    this.editingProjectTeamMemberIndex = -1;
  }

  addProjectRisk(): void {
    this.projectForm.risks.push({
      title: '',
      impact: 'Medium',
      mitigation: ''
    });
    this.editingProjectRiskIndex = this.projectForm.risks.length - 1;
  }

  editProjectRisk(index: number): void {
    this.editingProjectRiskIndex = index;
  }

  removeProjectRisk(index: number): void {
    this.projectForm.risks.splice(index, 1);
    this.editingProjectRiskIndex = -1;
  }

  openTab(tab: MainTab): void {
    this.activeTab = tab;
    this.savePreference('construction-sites.active-tab', tab);
  }

  resetToFirstPage(): void {
    this.activeTab = 'dashboard';
    this.activeProjectTab = 'contract';
    this.projectFormTab = 0;
    this.isProjectModalOpen = false;
    this.isTenderModalOpen = false;
    this.isDocumentModalOpen = false;
    this.isScopeModalOpen = false;
    this.isBoqModalOpen = false;
    this.isRiskModalOpen = false;
    this.isChangeOrderModalOpen = false;
    this.isPhotoModalOpen = false;
    this.isMaterialModalOpen = false;
    this.isSubcontractorModalOpen = false;
    this.isObservationModalOpen = false;
    this.isSnagModalOpen = false;
    this.isHandoverCertificateModalOpen = false;
    this.isScheduleActivityAddOpen = false;
    this.isScheduleActivityEditOpen = false;
    this.isInvoiceWizardOpen = false;
  }

  setProjectTab(tab: ProjectDetailTab): void {
    this.activeProjectTab = tab;
    this.savePreference('construction-sites.project-tab', tab);
  }

  private savePreference(key: string, value: string): void {
    this.appPreferences[key] = value;
    if (!this.applyingPreferences) this.appPreferencesService.save(key, value);
  }

  // ====================================================
  // EXECUTIVE DASHBOARD
  // ====================================================

  projects: Project[] = [
    {
      code: 'PRJ-101',
      name: 'Al-Mamar Premium Residential Towers',
      budget: 150,
      actual: 98.5,
      spentPercent: 66,
      status: 'On Track'
    },
    {
      code: 'PRJ-102',
      name: 'Riyadh Ring Road Storm Drainage - Zone B',
      budget: 88,
      actual: 82.1,
      spentPercent: 93,
      status: 'On Track'
    },
    {
      code: 'PRJ-103',
      name: 'Diriyah Heritage Hotel Precast Facades',
      budget: 42,
      actual: 35,
      spentPercent: 83,
      status: 'On Track'
    },
    {
      code: 'PRJ-104',
      name: 'Al-Mamar Precast Factory Expansion - Line 4',
      budget: 26,
      actual: 29.5,
      spentPercent: 100,
      status: 'Over budget!'
    },
    {
      code: 'PRJ-105',
      name: 'Dammam Industrial Port Logistics Depot',
      budget: 110,
      actual: 12,
      spentPercent: 11,
      status: 'Planning'
    }
  ];

  get totalBudget(): number {
    return this.projects.reduce(
      (total, project) => total + project.budget,
      0
    );
  }

  get activeProjects(): number {
    return this.registryProjects.filter(
      project => project.status === 'Active'
    ).length;
  }

  get delayedProjects(): number {
    return this.registryProjects.filter(
      project => project.status === 'At Risk'
    ).length;
  }

  get planningProjects(): number {
    return this.registryProjects.filter(
      project => project.status === 'Planning'
    ).length;
  }

  get overallProgress(): number {
    if (!this.registryProjects.length) {
      return 0;
    }

    const total = this.registryProjects.reduce(
      (sum, project) => sum + project.progress,
      0
    );

    return Math.round(total / this.registryProjects.length);
  }

  spentWidth(project: Project): number {
    if (project.budget <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(0, (project.actual / project.budget) * 100)
    );
  }

  milestones: Milestone[] = [
    {
      project: 'Al-Mamar Premium Residential Towers',
      name: 'Core Structure Topping Out',
      date: '2026-09-01'
    },
    {
      project: 'Al-Mamar Premium Residential Towers',
      name: 'MEP Rough-Ins',
      date: '2026-12-15'
    },
    {
      project: 'Al-Mamar Premium Residential Towers',
      name: 'Finishing & Handover',
      date: '2027-03-30'
    },
    {
      project: 'Riyadh Ring Road Storm Drainage - Zone B',
      name: 'System Testing & Handover',
      date: '2026-08-30'
    },
    {
      project: 'Diriyah Heritage Hotel Precast Facades',
      name: 'Site Installation',
      date: '2026-09-15'
    }
  ];

  addProject(): void {
    this.isEditingProject = false;
    this.editingProjectCode = null;
    this.editingProjectBoqLineIndex = -1;
    this.editingProjectTeamMemberIndex = -1;
    this.editingProjectRiskIndex = -1;
    this.projectForm = this.createDefaultProjectForm();
    this.projectFormTab = 0;
    this.projectFormError = '';
    this.isProjectModalOpen = true;
  }

  convertTender(): void {
    this.projectFormError = '';
    this.isTenderModalOpen = true;
  }

  closeProjectModal(): void {
    this.isProjectModalOpen = false;
    this.isEditingProject = false;
    this.editingProjectCode = null;
    this.editingProjectBoqLineIndex = -1;
    this.editingProjectTeamMemberIndex = -1;
    this.editingProjectRiskIndex = -1;
    this.projectFormError = '';
  }

  closeTenderModal(): void {
    this.isTenderModalOpen = false;
    this.projectFormError = '';
  }

  selectProjectFormTab(index: number): void {
    this.projectFormTab = Math.max(0, Math.min(this.projectFormTabs.length - 1, index));
  }

  editProjectData(): void {
    const project = this.selectedRegistryProject;
    const dashboardProject = this.projects.find(item => item.code === project.code);
    this.isEditingProject = true;
    this.editingProjectCode = project.code;
    this.editingProjectBoqLineIndex = -1;
    this.editingProjectTeamMemberIndex = -1;
    this.editingProjectRiskIndex = -1;
    this.projectForm = {
      ...this.createDefaultProjectForm(),
      code: project.code,
      sector: project.sector,
      status: project.status,
    nameAr: this.projectRecords.get(project.code)?.nameArabic ?? project.name,
      nameEn: project.name,
    clientAr: this.projectRecords.get(project.code)?.clientArabic ?? project.client,
      clientEn: project.client,
    managerAr: this.projectRecords.get(project.code)?.managerArabic ?? project.manager,
      managerEn: project.manager,
      consultantAr: project.consultant,
      locationAr: project.location,
      contractNumber: this.contract.reference,
      signingDate: this.contract.signingDate,
      contractTerms: this.contract.terms,
      retentionPercent: this.contract.retention,
      budget: project.budget,
      actualCost: (dashboardProject?.actual ?? 0) * 1000000,
      progress: project.progress,
      retentionAmount: this.contract.retentionAmount,
      durationMonths: Number.parseInt(project.duration, 10) || 18,
      plannedStartDate: this.projectRecords.get(project.code)?.plannedStartDate ||
        this.createDefaultProjectForm().plannedStartDate,
      plannedEndDate: /^\d{4}-\d{2}-\d{2}$/.test(project.handover)
        ? project.handover
        : this.createDefaultProjectForm().plannedEndDate,
      handover: project.handover,
      scope: this.scopeDescription,
      boqItems: this.boqItems.map(item => ({
        code: item.code,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice
      })),
      teamMembers: this.teamMembers.map(member => ({
        name: member.name,
        role: member.role,
        phone: member.phone,
        email: member.email ?? ''
      })),
      risks: this.risks.map(risk => ({
        title: risk.title,
        impact: risk.level,
        mitigation: risk.mitigation ?? risk.description,
        category: risk.category ?? '',
        probability: risk.probability ?? ''
      }))
    };
    this.projectFormTab = 0;
    this.projectFormError = '';
    this.isProjectModalOpen = true;
  }

  saveProjectForm(): void {
    const form = this.projectForm;

    const projectCode = form.code.trim();
    if (this.isEditingProject && projectCode !== this.editingProjectCode) {
      this.projectFormError = 'Project codes cannot be changed after creation.';
      this.projectForm.code = this.editingProjectCode ?? projectCode;
      return;
    }
    const hasDuplicateCode = this.registryProjects.some(project =>
      project.code === projectCode && project.code !== this.editingProjectCode
    );
    if (!projectCode || hasDuplicateCode || !form.nameEn.trim() || !form.nameAr.trim() ||
        !form.clientEn.trim() || !form.clientAr.trim() || !form.budget ||
        !Number.isFinite(Number(form.budget)) || form.budget <= 0) {
      this.projectFormError =
        hasDuplicateCode
          ? `Project code ${projectCode} is already in use.`
          : 'Complete the required project, client, and budget fields before creating the project.';
      this.projectFormTab = hasDuplicateCode || !projectCode ||
        !form.nameEn.trim() || !form.nameAr.trim() ||
        !form.clientEn.trim() || !form.clientAr.trim() ? 0 : 1;
      return;
    }
    const retentionAmount = Number(form.retentionAmount ?? 0);
    if (!Number.isFinite(retentionAmount) || retentionAmount < 0 ||
        retentionAmount > Number(form.budget) ||
        !Number.isFinite(Number(form.durationMonths)) ||
        Number(form.durationMonths) <= 0 || !form.plannedStartDate ||
        !form.plannedEndDate || !form.contractNumber.trim() ||
        new Date(form.plannedEndDate).getTime() < new Date(form.plannedStartDate).getTime()) {
      this.projectFormError = 'Enter valid contract dates, retention amount, and project duration.';
      this.projectFormTab = 1;
      return;
    }

    const budget = Number(form.budget);
    const actualCost = Number(form.actualCost ?? 0);
    const progress = Number(form.progress ?? 0);
    if (!Number.isFinite(actualCost) || actualCost < 0 ||
        !Number.isFinite(progress) || progress < 0 || progress > 100) {
      this.projectFormError = 'Enter a valid cost to date and physical progress between 0 and 100%.';
      this.projectFormTab = 1;
      return;
    }

    const project: RegistryProject = {
      code: projectCode,
      name: form.nameEn.trim(),
      client: form.clientEn.trim(),
      location: form.locationAr.trim() || 'Riyadh',
      sector: form.sector,
      status: form.status,
      budget,
      progress,
      manager: form.managerEn.trim(),
      consultant: form.consultantAr.trim(),
      duration: `${form.durationMonths ?? 18} Months`,
      handover: form.plannedEndDate
    };
    const previousProjectName = this.registryProjects.find(
      item => item.code === projectCode
    )?.name;

    const dashboardProject: Project = {
      code: project.code,
      name: project.name,
      budget: budget / 1000000,
      actual: actualCost / 1000000,
      spentPercent: budget > 0 ? Math.min(100, Math.round(actualCost / budget * 100)) : 0,
      status: project.status === 'Planning'
        ? 'Planning'
        : project.status === 'At Risk' ? 'At Risk' : 'On Track'
    };

    if (this.isEditingProject && this.editingProjectCode) {
      const previousCode = this.editingProjectCode;
      this.registryProjects = this.registryProjects.map(item =>
        item.code === previousCode ? project : item
      );
      this.projects = this.projects.map(item =>
        item.code === previousCode ? dashboardProject : item
      );
      this.milestones = this.milestones.map(milestone =>
        milestone.projectCode === previousCode ||
        (!milestone.projectCode && milestone.project === previousProjectName)
          ? { ...milestone, projectCode: previousCode, project: project.name }
          : milestone
      );
    } else {
      this.registryProjects.unshift(project);
      this.projects.unshift(dashboardProject);
    }
    this.selectedProjectId = project.code;
    this.contract = {
      ...this.contract,
      reference: form.contractNumber.trim() || `CNT-${project.code}-2026`,
      signingDate: form.signingDate,
      terms: form.contractTerms,
      retention: budget > 0 ? retentionAmount / budget * 100 : 0,
      value: budget,
      retentionAmount
    };
    const existingRecord = this.projectRecords.get(projectCode);
    if (existingRecord) {
      existingRecord.nameArabic = form.nameAr.trim();
      existingRecord.clientArabic = form.clientAr.trim();
      existingRecord.managerArabic = form.managerAr.trim();
      existingRecord.plannedStartDate = form.plannedStartDate;
      this.projectRecords.set(projectCode, existingRecord);
    } else {
      this.projectRecords.set(projectCode, {
        ...this.createEmptyProjectRecord(project),
        nameArabic: form.nameAr.trim(),
        clientArabic: form.clientAr.trim(),
        managerArabic: form.managerAr.trim(),
        plannedStartDate: form.plannedStartDate
      });
    }
    this.scopeDescription = form.scope.trim();
    if (this.isEditingProject) {
      this.projects = this.projects.map(item =>
        item.code === project.code
          ? { ...item, actual: actualCost / 1000000, spentPercent: Math.min(100, Math.round(actualCost / budget * 100)) }
          : item
      );
    }
    this.boqItems = form.boqItems
      .filter(item => item.description.trim())
      .map(item => ({
      code: item.code,
      description: item.description.trim(),
      unit: 'Item',
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice)
    }));
    this.teamMembers = form.teamMembers
      .filter(member => member.name.trim() || member.role.trim() || member.phone.trim() || member.email.trim())
      .map(member => ({
      name: member.name.trim(),
      role: member.role.trim(),
      phone: member.phone.trim(),
      email: member.email.trim()
    }));
    this.risks = form.risks
      .filter(risk => risk.title.trim() || risk.mitigation.trim())
      .map(risk => ({
        level: risk.impact,
        title: risk.title.trim(),
        description: risk.mitigation.trim(),
        owner: project.manager,
        status: 'Open',
        category: risk.category ?? '',
        probability: risk.probability ?? '',
        mitigation: risk.mitigation.trim()
      }));
    this.openTab('registry');
    this.setProjectTab('contract');
    this.closeProjectModal();
  }

  executeTenderConversion(): void {
    const tender = this.selectedTender;

    if (!tender) {
      this.projectFormError = 'There are no won tenders available to convert.';
      return;
    }

    this.projectFormError = '';
    this.projectsApi.convertWonTender(tender.reference).subscribe({
      next: converted => {
        this.projectRecords.set(converted.code, converted);
        this.registryProjects.unshift(this.toRegistryProject(converted));
        this.projects.unshift(this.toDashboardProject(converted));
        this.milestones = this.milestones.filter(item => item.project !== converted.name);
        this.selectedProjectId = converted.code;
        this.availableTenders = this.availableTenders.filter(
          item => item.reference !== tender.reference
        );
        this.openTab('registry');
        this.setProjectTab('contract');
        this.closeTenderModal();
      },
      error: error => {
        this.projectFormError = error.status === 409
          ? `Tender ${tender.reference} has already been converted.`
          : error.status === 400
            ? 'Only a won or awarded tender can be converted.'
            : `Tender ${tender.reference} could not be converted. Check the server connection and try again.`;
      }
    });
  }

  private dateAfterMonths(months: number): string {
    const handover = new Date();
    handover.setMonth(handover.getMonth() + months);
    return handover.toISOString().slice(0, 10);
  }

  reviewRisk(): void {
    this.openTab('registry');
    this.selectedProjectId = 'PRJ-104';
    this.setProjectTab('risks');
  }

  // ====================================================
  // PROJECT REGISTRY
  // ====================================================

  registryProjects: RegistryProject[] = [
    {
      code: 'PRJ-101',
      name: 'Al-Mamar Premium Residential Towers',
      client: 'Basmat Real Estate',
      location: 'Riyadh',
      sector: 'Construction',
      status: 'Active',
      budget: 150000000,
      progress: 68,
      manager: 'Eng. Fahad Al-Otaibi',
      consultant: 'الشركة العربية للاستشارات الهندسية',
      duration: '18 Months',
      handover: '2027-03-30'
    },
    {
      code: 'PRJ-102',
      name: 'Riyadh Ring Road Storm Drainage - Zone B',
      client: 'Riyadh Development Authority',
      location: 'Riyadh, Saudi Arabia',
      sector: 'Commercial',
      status: 'Active',
      budget: 88000000,
      progress: 85,
      manager: 'Eng. Khalid Al-Harbi',
      consultant: 'AECOM',
      duration: '18 Months',
      handover: '15 March 2027'
    },
    {
      code: 'PRJ-103',
      name: 'Diriyah Heritage Hotel Precast Facades',
      client: 'Municipality of Riyadh',
      location: 'North Riyadh',
      sector: 'Infrastructure',
      status: 'Active',
      budget: 42000000,
      progress: 72,
      manager: 'Eng. Omar Al-Qahtani',
      consultant: 'Parsons',
      duration: '16 Months',
      handover: '20 January 2027'
    },
    {
      code: 'PRJ-104',
      name: 'Al-Mamar Precast Factory Expansion - Line 4',
      client: 'Al-Mamar Industrial',
      location: 'Riyadh Industrial City',
      sector: 'Industrial',
      status: 'At Risk',
      budget: 26000000,
      progress: 40,
      manager: 'Eng. Saad Al-Dosari',
      consultant: 'Khatib & Alami',
      duration: '14 Months',
      handover: '30 April 2027'
    },
    {
      code: 'PRJ-105',
      name: 'Dammam Industrial Port Logistics Depot',
      client: 'Eastern Logistics Group',
      location: 'Dammam, Saudi Arabia',
      sector: 'Logistics',
      status: 'Planning',
      budget: 110000000,
      progress: 80,
      manager: 'Eng. Nasser Al-Salem',
      consultant: 'WSP',
      duration: '30 Months',
      handover: '31 December 2028'
    }
  ];

  private selectedProjectIdValue = 'PRJ-101';

  get selectedProjectId(): string {
    return this.selectedProjectIdValue;
  }

  set selectedProjectId(value: string) {
    if (value === this.selectedProjectIdValue) {
      return;
    }
    if (this.workspaceReady && !this.applyingDatabaseState) {
      const previous = this.registryProjects.find(project => project.code === this.selectedProjectIdValue);
      if (previous) {
        this.projectRecords.set(previous.code, this.createSelectedProjectRecord(previous));
      }
    }
    this.selectedProjectIdValue = value;
    this.savePreference('construction-sites.selected-project', value);
    if (this.workspaceReady && !this.applyingDatabaseState) {
      const record = this.projectRecords.get(value);
      if (record) {
        this.applyProjectRecord(record);
      } else {
        const project = this.registryProjects.find(item => item.code === value);
        if (project) {
          this.applyProjectRecord(this.createEmptyProjectRecord(project));
        }
      }
      this.loadCriticalPathPreference();
    }
  }

  get selectedRegistryProject(): RegistryProject {
    return this.registryProjects.find(
      project => project.code === this.selectedProjectId
    ) ?? this.registryProjects[0];
  }

  selectRegistryProject(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.selectedProjectId = target.value;
  }

  // ====================================================
  // CONTRACT INFORMATION
  // ====================================================

  contract: Contract = {
    reference: 'CNT-PRJ-101-2026',
    signingDate: '2025-01-10',
    value: 150000000,
    terms: 'معايير جودة وضمان عالي (Lump Sum) عقد مقاولة عامة بالقطعة',
    retention: 5,
    retentionAmount: 7500000
  };

  downloadContract(): void {
    const content = [
      'BASMAT OS - PROJECT CONTRACT',
      `Project: ${this.selectedRegistryProject.name}`,
      `Project Reference: ${this.selectedRegistryProject.code}`,
      `Contract Reference: ${this.contract.reference}`,
      `Signing Date: ${this.contract.signingDate}`,
      `Contract Value: ${this.contract.value} SAR`,
      `Contract Type: ${this.contract.terms}`,
      `Retention: ${this.contract.retention}%`,
      `Retention Amount: ${this.contract.retentionAmount} SAR`
    ].join('\n');

    this.downloadTextFile(
      content,
      `${this.contract.reference}.txt`
    );
  }

  // ====================================================
  // PROJECT TEAM
  // ====================================================

  teamMembers: TeamMember[] = [
    {
      name: 'Eng. Fahad Al-Otaibi',
      role: 'Project Manager',
      phone: '+966 50 123 4567'
    },
    {
      name: 'Eng. Tariq Al-Jameel',
      role: 'Lead Site Engineer',
      phone: '+966 54 987 6543'
    },
    {
      name: 'Eng. Sara Al-Hassan',
      role: 'QA/QC Manager',
      phone: '+966 55 456 7890'
    }
  ];

  // ====================================================
  // SCOPE & BOQ
  // ====================================================

  boqItems: BOQItem[] = [];

  scopeDescription =
    'Execution of all civil, structural, architectural, electrical, and mechanical works per approved drawings and specs.';
  scopeArabicDescription =
    'تنفيذ وصيانة كافة الأعمال الإنشائية والمعمارية والميكانيكية وفق المواصفات المعتمدة.';

  updateScope(): void {
    this.scopeForm = {
      arabic: this.scopeArabicDescription,
      english: this.scopeDescription
    };
    this.scopeFormError = '';
    this.isScopeModalOpen = true;
  }

  closeScopeModal(): void {
    this.isScopeModalOpen = false;
    this.scopeFormError = '';
  }

  saveScope(): void {
    if (!this.scopeForm.arabic.trim() || !this.scopeForm.english.trim()) {
      this.scopeFormError = 'Enter both Arabic and English scope descriptions.';
      return;
    }

    this.scopeArabicDescription = this.scopeForm.arabic.trim();
    this.scopeDescription = this.scopeForm.english.trim();
    this.closeScopeModal();
  }

  addBoqItem(): void {
    this.editingBoqItem = null;
    this.boqForm = this.createDefaultBoqForm();
    this.boqForm.code = `${this.boqItems.length + 1}.1`;
    this.selectedBoqSpecialty = '';
    this.boqFormError = '';
    this.isBoqModalOpen = true;
  }

  closeBoqModal(): void {
    this.isBoqModalOpen = false;
    this.boqFormError = '';
    this.editingBoqItem = null;
  }

  editBoqItem(item: BOQItem): void {
    this.editingBoqItem = item;
    this.boqForm = { ...item };
    this.selectedBoqSpecialty = '';
    this.boqFormError = '';
    this.isBoqModalOpen = true;
  }

  saveBoqItem(): void {
    const quantity = Number(this.boqForm.quantity);
    const unitPrice = Number(this.boqForm.unitPrice);
    if (!this.boqForm.description.trim() || !this.boqForm.unit ||
        !Number.isFinite(quantity) || quantity <= 0 ||
        !Number.isFinite(unitPrice) || unitPrice < 0) {
      this.boqFormError = 'Complete the BOQ description, unit, quantity, and unit price.';
      return;
    }

    const updatedItem: BOQItem = {
      code: this.boqForm.code.trim() || `BOQ-${String(this.boqItems.length + 1).padStart(3, '0')}`,
      description: this.boqForm.description.trim(),
      unit: this.boqForm.unit,
      quantity,
      unitPrice
    };
    if (this.editingBoqItem) {
      const index = this.boqItems.indexOf(this.editingBoqItem);
      if (index >= 0) {
        this.boqItems[index] = updatedItem;
      }
    } else {
      this.boqItems.push(updatedItem);
    }
    this.closeBoqModal();
  }

  deleteBoqItem(item: BOQItem): void {
    if (this.confirmRecordDelete(`BOQ item ${item.code}`)) {
      this.boqItems = this.boqItems.filter(current => current !== item);
    }
  }

  selectBoqSpecialty(): void {
    this.boqForm.description = this.selectedBoqSpecialty;
  }

  // ====================================================
  // RISKS & CHANGES
  // ====================================================

  risks: Risk[] = [];

  addRisk(): void {
    this.editingRisk = null;
    this.riskForm = this.createDefaultRiskForm();
    this.riskFormError = '';
    this.isRiskModalOpen = true;
  }

  closeRiskModal(): void {
    this.isRiskModalOpen = false;
    this.riskFormError = '';
    this.editingRisk = null;
  }

  editRisk(risk: Risk): void {
    this.editingRisk = risk;
    this.riskForm = {
      title: risk.title,
      category: risk.category ?? 'فني (Technical)',
      probability: risk.probability ?? 'متوسطة (Medium)',
      impact: risk.level,
      mitigation: risk.mitigation ?? risk.description
    };
    this.riskFormError = '';
    this.isRiskModalOpen = true;
  }

  saveRisk(): void {
    const form = this.riskForm;
    if (!form.title.trim() || !form.mitigation.trim()) {
      this.riskFormError = 'Enter a risk description and mitigation plan.';
      return;
    }

    const updatedRisk: Risk = {
      level: form.impact,
      title: form.title.trim(),
      description: form.mitigation.trim(),
      owner: this.selectedRegistryProject.manager,
      status: 'Open',
      category: form.category,
      probability: form.probability,
      mitigation: form.mitigation.trim()
    };
    if (this.editingRisk) {
      updatedRisk.owner = this.editingRisk.owner;
      updatedRisk.status = this.editingRisk.status;
      const index = this.risks.indexOf(this.editingRisk);
      if (index >= 0) {
        this.risks[index] = updatedRisk;
      }
    } else {
      this.risks.unshift(updatedRisk);
    }
    this.closeRiskModal();
  }

  deleteRisk(risk: Risk): void {
    if (this.confirmRecordDelete(`risk "${risk.title}"`)) {
      this.risks = this.risks.filter(current => current !== risk);
    }
  }

  changeOrders: ChangeOrder[] = [];

  addChangeOrder(): void {
    this.editingChangeOrder = null;
    this.changeOrderForm = this.createDefaultChangeOrderForm();
    this.changeOrderFormError = '';
    this.isChangeOrderModalOpen = true;
  }

  closeChangeOrderModal(): void {
    this.isChangeOrderModalOpen = false;
    this.changeOrderFormError = '';
    this.editingChangeOrder = null;
  }

  editChangeOrder(order: ChangeOrder): void {
    this.editingChangeOrder = order;
    this.changeOrderForm = { ...order };
    this.changeOrderFormError = '';
    this.isChangeOrderModalOpen = true;
  }

  saveChangeOrder(): void {
    const form = this.changeOrderForm;
    if (!form.reference.trim() || !form.title.trim() ||
        !form.requestDate || !Number.isFinite(Number(form.amount)) ||
        Number(form.amount) < 0 || !Number.isFinite(Number(form.extensionDays)) ||
        Number(form.extensionDays) < 0) {
      this.changeOrderFormError = 'Complete the change order fields with valid amount and extension values.';
      return;
    }

    const updatedOrder: ChangeOrder = {
      ...form,
      reference: form.reference.trim(),
      title: form.title.trim(),
      amount: Number(form.amount),
      extensionDays: Number(form.extensionDays)
    };
    if (this.editingChangeOrder) {
      const index = this.changeOrders.indexOf(this.editingChangeOrder);
      if (index >= 0) {
        this.changeOrders[index] = updatedOrder;
      }
    } else {
      this.changeOrders.unshift(updatedOrder);
    }
    this.closeChangeOrderModal();
  }

  deleteChangeOrder(order: ChangeOrder): void {
    if (this.confirmRecordDelete(`change order ${order.reference}`)) {
      this.changeOrders = this.changeOrders.filter(current => current !== order);
    }
  }

  // ====================================================
  // DOCUMENTS
  // ====================================================

  documents: ProjectDocument[] = [];

  addDocument(): void {
    this.editingDocument = null;
    this.documentForm = this.createDefaultDocumentForm();
    this.documentFormError = '';
    this.isDocumentModalOpen = true;
  }

  closeDocumentModal(): void {
    this.isDocumentModalOpen = false;
    this.documentFormError = '';
    this.editingDocument = null;
  }

  editDocument(document: ProjectDocument): void {
    this.editingDocument = document;
    this.documentForm = {
      reference: document.reference,
      type: document.type,
      subject: document.subject,
      sender: document.sender,
      recipient: document.recipient
    };
    this.documentFormError = '';
    this.isDocumentModalOpen = true;
  }

  saveDocument(): void {
    const form = this.documentForm;
    if (!form.reference.trim() || !form.subject.trim() ||
        !form.type.trim() || !form.sender.trim() || !form.recipient.trim()) {
      this.documentFormError = 'Complete all required document fields.';
      return;
    }

    const updatedDocument: ProjectDocument = {
      ...this.editingDocument,
      ...form,
      reference: form.reference.trim(),
      subject: form.subject.trim(),
      sender: form.sender.trim(),
      recipient: form.recipient.trim(),
      date: this.editingDocument?.date ?? new Date().toISOString().slice(0, 10),
      status: this.editingDocument?.status ?? 'Registered'
    };
    if (this.editingDocument) {
      const index = this.documents.indexOf(this.editingDocument);
      if (index >= 0) {
        this.documents[index] = updatedDocument;
      }
    } else {
      this.documents.unshift(updatedDocument);
    }
    this.closeDocumentModal();
  }

  deleteDocument(document: ProjectDocument): void {
    if (this.confirmRecordDelete(`document ${document.reference}`)) {
      this.documents = this.documents.filter(current => current !== document);
    }
  }

  sitePhotos: SitePhoto[] = [];

  addPhoto(): void {
    this.editingPhoto = null;
    this.photoForm = { title: '', url: '' };
    this.photoFormError = '';
    this.isPhotoModalOpen = true;
  }

  closePhotoModal(): void {
    this.isPhotoModalOpen = false;
    this.photoFormError = '';
    this.editingPhoto = null;
  }

  editPhoto(photo: SitePhoto): void {
    this.editingPhoto = photo;
    this.photoForm = { ...photo };
    this.photoFormError = '';
    this.isPhotoModalOpen = true;
  }

  savePhoto(): void {
    const title = this.photoForm.title.trim();
    const url = this.photoForm.url.trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      this.photoFormError = 'Enter a valid photo URL beginning with https://.';
      return;
    }

    if (!title || !['https:', 'http:'].includes(parsedUrl.protocol)) {
      this.photoFormError = 'Enter a photo title and a valid http or https image URL.';
      return;
    }

    const updatedPhoto = { title, url: parsedUrl.toString() };
    if (this.editingPhoto) {
      const index = this.sitePhotos.indexOf(this.editingPhoto);
      if (index >= 0) {
        this.sitePhotos[index] = updatedPhoto;
      }
    } else {
      this.sitePhotos.unshift(updatedPhoto);
    }
    this.closePhotoModal();
  }

  deletePhoto(photo: SitePhoto): void {
    if (this.confirmRecordDelete(`site photo "${photo.title}"`)) {
      this.sitePhotos = this.sitePhotos.filter(current => current !== photo);
    }
  }

  // ====================================================
  // FINANCIAL INVOICES
  // ====================================================

  invoices: Invoice[] = [
    {
      reference: 'IPC-CLN-004',
      type: 'Client',
      party: 'Basmat Real Estate',
      submissionDate: '2026-07-01',
      dueDate: '2026-08-15',
      gross: 4500000,
      deductions: 1248750,
      net: 3251250,
      status: 'Approved',
    },
    {
      reference: 'SUB-INV-2026-014',
      type: 'Subcontractor',
      party: 'Asas Shoring & Excavation Co.',
      submissionDate: '2026-07-05',
      dueDate: '2026-08-20',
      gross: 1800000,
      deductions: 295000,
      net: 1505000,
      status: 'Approved',
    },
    {
      reference: 'IPC-CLN-002',
      type: 'Client',
      party: 'Basmat Real Estate',
      submissionDate: '2026-05-10',
      dueDate: '2026-06-25',
      gross: 3500000,
      deductions: 971250,
      net: 2528750,
      status: 'Paid',
    },
    {
      reference: 'IPC-CLN-001',
      type: 'Client',
      party: 'Basmat Real Estate',
      submissionDate: '2026-08-01',
      dueDate: '2026-08-31',
      gross: 5200000,
      deductions: 1443000,
      net: 3757000,
      status: 'Draft',
    }
  ];

  invoiceFilter: 'All' | 'Client' | 'Subcontractor' = 'All';
  invoiceSearch = '';

  setInvoiceFilter(value: string): void {
    if (
      value === 'All' ||
      value === 'Client' ||
      value === 'Subcontractor'
    ) {
      this.invoiceFilter = value;
    }
  }

  get filteredInvoices(): Invoice[] {
    const query = this.invoiceSearch.trim().toLowerCase();

    return this.invoices.filter(invoice => {
      const matchesType =
        this.invoiceFilter === 'All' ||
        invoice.type === this.invoiceFilter;
      const matchesSearch =
        !query ||
        [invoice.reference, invoice.party, invoice.type]
          .some(value => value.toLowerCase().includes(query));

      return matchesType && matchesSearch;
    });
  }

  get totalInvoiceValue(): number {
    return this.invoices.reduce(
      (total, invoice) => total + invoice.net,
      0
    );
  }

  get clientClaims(): number {
    return this.invoices
      .filter(invoice => invoice.type === 'Client')
      .reduce((total, invoice) => total + invoice.net, 0);
  }

  get subcontractorClaims(): number {
    return this.invoices
      .filter(invoice => invoice.type === 'Subcontractor')
      .reduce((total, invoice) => total + invoice.net, 0);
  }

  get pendingApprovals(): number {
    return this.invoices.filter(
      invoice =>
        invoice.status === 'Draft'
    ).length;
  }

  get collectedClientClaims(): number {
    return this.invoices
      .filter(invoice => invoice.type === 'Client' && invoice.status === 'Paid')
      .reduce((total, invoice) => total + invoice.net, 0);
  }

  get clientInvoiceCount(): number {
    return this.invoices.filter(invoice => invoice.type === 'Client').length;
  }

  get subcontractorInvoiceCount(): number {
    return this.invoices.filter(invoice => invoice.type === 'Subcontractor').length;
  }

  get invoiceGrossCurrentWork(): number {
    return this.invoiceForm.boqLines.reduce(
      (total, line) => total + Number(line.currentQuantity || 0) * Number(line.unitPrice || 0),
      0
    );
  }

  get invoiceCumulativeQuantity(): number[] {
    return this.invoiceForm.boqLines.map(
      line => Number(line.previousQuantity || 0) + Number(line.currentQuantity || 0)
    );
  }

  get invoiceAdvanceRecovery(): number {
    return this.invoiceGrossCurrentWork * Number(this.invoiceForm.advanceRecoveryRate || 0) / 100;
  }

  get invoiceRetentionDeduction(): number {
    return this.invoiceGrossCurrentWork * Number(this.invoiceForm.retentionRate || 0) / 100;
  }

  get invoiceTotalDeductions(): number {
    return this.invoiceAdvanceRecovery + this.invoiceRetentionDeduction +
      Number(this.invoiceForm.penalties || 0);
  }

  get invoiceVatAmount(): number {
    return this.invoiceGrossCurrentWork * Number(this.invoiceForm.vatRate || 0) / 100;
  }

  get invoiceNetAmountDue(): number {
    return this.invoiceGrossCurrentWork - this.invoiceTotalDeductions + this.invoiceVatAmount;
  }

  get invoiceDueDate(): string {
    if (!this.invoiceForm.submissionDate) {
      return '';
    }

    const due = new Date(`${this.invoiceForm.submissionDate}T00:00:00Z`);
    due.setUTCDate(due.getUTCDate() + Number(this.invoiceForm.paymentTerms || 0));
    return due.toISOString().slice(0, 10);
  }

  createProgressInvoice(): void {
    this.invoiceForm = this.createDefaultInvoiceForm();
    this.invoiceWizardStep = 0;
    this.invoiceWizardError = '';
    this.isInvoiceWizardOpen = true;
  }

  closeInvoiceWizard(): void {
    this.isInvoiceWizardOpen = false;
    this.invoiceWizardError = '';
  }

  selectInvoiceProject(): void {
    const project = this.registryProjects.find(
      item => item.code === this.invoiceForm.projectCode
    );
    if (project) {
      this.invoiceForm.party = project.client;
    }
  }

  updateInvoiceType(): void {
    const prefix = this.invoiceForm.type === 'Client' ? 'IPC-CLN' : 'SUB-INV-2026';
    const projectInvoices = this.invoiceForm.projectCode === this.selectedProjectId
      ? this.invoices
      : this.projectRecords.get(this.invoiceForm.projectCode)?.invoices ?? [];
    const nextNumber = this.invoiceForm.type === 'Client'
      ? 535 + projectInvoices.filter(invoice => invoice.type === 'Client').length - 3
      : 15 + projectInvoices.filter(invoice => invoice.type === 'Subcontractor').length - 1;
    this.invoiceForm.reference = `${prefix}-${String(Math.max(nextNumber, 1)).padStart(3, '0')}`;
  }

  addInvoiceBoqLine(): void {
    this.invoiceForm.boqLines.push({
      code: `${this.invoiceForm.boqLines.length + 1}.01`,
      description: '',
      unit: '',
      unitPrice: 0,
      previousQuantity: 0,
      currentQuantity: 0
    });
  }

  removeInvoiceBoqLine(index: number): void {
    this.invoiceForm.boqLines.splice(index, 1);
  }

  goToInvoiceWizardStep(step: number): void {
    if (step <= this.invoiceWizardStep) {
      this.invoiceWizardStep = step;
      this.invoiceWizardError = '';
    }
  }

  nextInvoiceWizardStep(): void {
    if (!this.validateInvoiceWizardStep(this.invoiceWizardStep)) {
      return;
    }
    this.invoiceWizardError = '';
    this.invoiceWizardStep += 1;
  }

  previousInvoiceWizardStep(): void {
    this.invoiceWizardStep = Math.max(0, this.invoiceWizardStep - 1);
    this.invoiceWizardError = '';
  }

  private validateInvoiceWizardStep(step: number): boolean {
    if (step === 0) {
      const projectInvoices = this.invoiceForm.projectCode === this.selectedProjectId
        ? this.invoices
        : this.projectRecords.get(this.invoiceForm.projectCode)?.invoices ?? [];
      if (projectInvoices.some(invoice =>
        invoice.reference === this.invoiceForm.reference.trim()
      )) {
        this.invoiceWizardError = 'This invoice number already exists for the selected project.';
        return false;
      }
      if (!this.invoiceForm.projectCode || !this.invoiceForm.reference.trim() ||
          !this.invoiceForm.party.trim() || !this.invoiceForm.period.trim() ||
          !this.invoiceForm.submissionDate) {
        this.invoiceWizardError = 'Complete all required contract and invoice information.';
        return false;
      }
    }

    if (step === 1 && (this.invoiceForm.boqLines.length === 0 ||
        this.invoiceForm.boqLines.some(line => !line.description.trim() || !line.unit ||
          !Number.isFinite(Number(line.unitPrice)) || line.unitPrice < 0 ||
          !Number.isFinite(Number(line.previousQuantity)) || line.previousQuantity < 0 ||
          !Number.isFinite(Number(line.currentQuantity)) || line.currentQuantity < 0) ||
        this.invoiceGrossCurrentWork <= 0)) {
      this.invoiceWizardError = 'Add valid BOQ lines and current quantities greater than zero.';
      return false;
    }

    if (step === 2 && [this.invoiceForm.advanceRecoveryRate, this.invoiceForm.retentionRate,
      this.invoiceForm.vatRate].some(rate => !Number.isFinite(Number(rate)) || rate < 0 || rate > 100) ||
      step === 2 && (!Number.isFinite(Number(this.invoiceForm.penalties)) || this.invoiceForm.penalties < 0)) {
      this.invoiceWizardError = 'Enter valid deduction and VAT rates between 0 and 100%.';
      return false;
    }
    return true;
  }

  saveProgressInvoice(): void {
    if (!this.validateInvoiceWizardStep(0) ||
        !this.validateInvoiceWizardStep(1) ||
        !this.validateInvoiceWizardStep(2)) {
      this.invoiceWizardStep = !this.validateInvoiceWizardStep(0) ? 0
        : !this.validateInvoiceWizardStep(1) ? 1 : 2;
      return;
    }

    const targetProject = this.registryProjects.find(
      project => project.code === this.invoiceForm.projectCode
    );
    if (!targetProject) {
      this.invoiceWizardError = 'Select a valid project before saving the invoice.';
      return;
    }

    const gross = this.invoiceGrossCurrentWork;
    const net = this.invoiceNetAmountDue;
    const invoice: Invoice = {
      reference: this.invoiceForm.reference.trim(),
      type: this.invoiceForm.type,
      party: this.invoiceForm.party.trim(),
      submissionDate: this.invoiceForm.submissionDate,
      dueDate: this.invoiceDueDate,
      gross,
      deductions: this.invoiceTotalDeductions,
      net,
      status: 'Draft',
      period: this.invoiceForm.period.trim(),
      vat: this.invoiceVatAmount,
      paymentTermsDays: Number(this.invoiceForm.paymentTerms),
      advanceRecoveryRate: Number(this.invoiceForm.advanceRecoveryRate),
      retentionRate: Number(this.invoiceForm.retentionRate),
      penalties: Number(this.invoiceForm.penalties),
      vatRate: Number(this.invoiceForm.vatRate),
      boqLines: this.invoiceForm.boqLines.map(line => ({ ...line }))
    };

    if (targetProject.code === this.selectedProjectId) {
      this.invoices.unshift(invoice);
    } else {
      const targetRecord = this.projectRecords.get(targetProject.code) ??
        this.createEmptyProjectRecord(targetProject);
      this.projectRecords.set(targetProject.code, {
        ...targetRecord,
        invoices: [invoice, ...targetRecord.invoices],
        invoiceBoqLines: [
          ...(targetRecord.invoiceBoqLines ?? []).filter(
            line => line.invoiceReference !== invoice.reference
          ),
          ...this.toInvoiceBoqRecords(invoice)
        ]
      });
    }
    this.closeInvoiceWizard();
  }

  private toInvoiceBoqRecords(invoice: Invoice): ConstructionInvoiceBoqLine[] {
    return (invoice.boqLines ?? []).map(line => ({
      invoiceReference: invoice.reference,
      code: line.code,
      description: line.description,
      unit: line.unit,
      unitPrice: line.unitPrice,
      previousQuantity: line.previousQuantity,
      currentQuantity: line.currentQuantity
    }));
  }

  removeInvoice(invoice: Invoice): void {
    if (!window.confirm(`Delete invoice ${invoice.reference}?`)) {
      return;
    }

    this.invoices = this.invoices.filter(item => item !== invoice);
  }

  editInvoice(invoice: Invoice): void {
    const amount = Number(
      window.prompt('Update current gross amount in SAR:', String(invoice.gross))
    );

    if (!Number.isFinite(amount) || amount < invoice.deductions) {
      window.alert('Gross amount must be valid and at least the deductions amount.');
      return;
    }

    invoice.gross = amount;
    invoice.net = amount - invoice.deductions + (invoice.vat ?? 0);
  }

  private confirmRecordDelete(description: string): boolean {
    return window.confirm(`Delete ${description}? This change will be saved to the project.`);
  }

  // ====================================================
  // MATERIALS
  // ====================================================

  materials: Material[] = [];

  private createDefaultMaterialForm(): {
    name: string;
    reference: string;
    supplier: string;
    supplierName: string;
    status: string;
  } {
    return {
      name: '',
      reference: `MAT-SUB-${195 + (this.materials?.length ?? 0)}`,
      supplier: '',
      supplierName: '',
      status: 'Approved (معتمد)'
    };
  }

  addMaterial(): void {
    this.editingMaterial = null;
    this.materialForm = this.createDefaultMaterialForm();
    this.materialFormError = '';
    this.isMaterialModalOpen = true;
  }

  closeMaterialModal(): void {
    this.isMaterialModalOpen = false;
    this.materialFormError = '';
    this.editingMaterial = null;
  }

  editMaterial(material: Material): void {
    this.editingMaterial = material;
    this.materialForm = {
      name: material.name,
      reference: material.reference,
      supplier: this.approvedSuppliers.includes(material.supplier) ? material.supplier : '',
      supplierName: this.approvedSuppliers.includes(material.supplier) ? '' : material.supplier,
      status: material.status
    };
    this.materialFormError = '';
    this.isMaterialModalOpen = true;
  }

  saveMaterial(): void {
    const form = this.materialForm;
    const supplier = form.supplierName.trim() || form.supplier.trim();
    if (!form.name.trim() || !form.reference.trim() || !supplier) {
      this.materialFormError = 'Enter a material name, submittal reference, and approved supplier.';
      return;
    }

    const updatedMaterial: Material = {
      name: form.name.trim(),
      reference: form.reference.trim(),
      supplier,
      status: form.status
    };
    if (this.editingMaterial) {
      const index = this.materials.indexOf(this.editingMaterial);
      if (index >= 0) {
        this.materials[index] = updatedMaterial;
      }
    } else {
      this.materials.unshift(updatedMaterial);
    }
    this.closeMaterialModal();
  }

  deleteMaterial(material: Material): void {
    if (this.confirmRecordDelete(`material "${material.name}"`)) {
      this.materials = this.materials.filter(current => current !== material);
    }
  }

  // ====================================================
  // SUBCONTRACTORS
  // ====================================================

  subcontractors: Subcontractor[] = [];

  private createDefaultSubcontractorForm(): {
    company: string;
    companyName: string;
    specialty: string;
    scope: string;
    value: number;
    progress: number;
  } {
    return {
      company: '',
      companyName: '',
      specialty: '',
      scope: '',
      value: 500000,
      progress: 0
    };
  }

  addSubcontractor(): void {
    this.editingSubcontractor = null;
    this.subcontractorForm = this.createDefaultSubcontractorForm();
    this.subcontractorFormError = '';
    this.isSubcontractorModalOpen = true;
  }

  closeSubcontractorModal(): void {
    this.isSubcontractorModalOpen = false;
    this.subcontractorFormError = '';
    this.editingSubcontractor = null;
  }

  editSubcontractor(subcontractor: Subcontractor): void {
    this.editingSubcontractor = subcontractor;
    this.subcontractorForm = {
      company: this.subcontractorCompanies.includes(subcontractor.name) ? subcontractor.name : '',
      companyName: this.subcontractorCompanies.includes(subcontractor.name) ? '' : subcontractor.name,
      specialty: this.subcontractorSpecialties.includes(subcontractor.trade) ? subcontractor.trade : '',
      scope: this.subcontractorSpecialties.includes(subcontractor.trade) ? '' : subcontractor.trade,
      value: subcontractor.value,
      progress: subcontractor.progress
    };
    this.subcontractorFormError = '';
    this.isSubcontractorModalOpen = true;
  }

  saveSubcontractor(): void {
    const form = this.subcontractorForm;
    const name = form.companyName.trim() || form.company.trim();
    const trade = form.scope.trim() || form.specialty.trim();
    const value = Number(form.value);
    const progress = Number(form.progress);
    if (!name || !trade || !Number.isFinite(value) || value < 0 ||
        !Number.isFinite(progress) || progress < 0 || progress > 100) {
      this.subcontractorFormError = 'Enter a company, assigned scope, valid contract value, and progress from 0 to 100%.';
      return;
    }

    const updatedSubcontractor: Subcontractor = {
      name, trade, value, progress,
      status: this.editingSubcontractor?.status ?? 'Active'
    };
    if (this.editingSubcontractor) {
      const index = this.subcontractors.indexOf(this.editingSubcontractor);
      if (index >= 0) {
        this.subcontractors[index] = updatedSubcontractor;
      }
    } else {
      this.subcontractors.unshift(updatedSubcontractor);
    }
    this.closeSubcontractorModal();
  }

  deleteSubcontractor(subcontractor: Subcontractor): void {
    if (this.confirmRecordDelete(`subcontractor "${subcontractor.name}"`)) {
      this.subcontractors = this.subcontractors.filter(current => current !== subcontractor);
    }
  }

  // ====================================================
  // QUALITY & SAFETY OBSERVATIONS
  // ====================================================

  observations: Observation[] = [];

  private createDefaultObservationForm(): {
    category: string;
    severity: string;
    details: string;
  } {
    return {
      category: 'جودة (Quality)',
      severity: 'Medium (متوسط)',
      details: ''
    };
  }

  addObservation(): void {
    this.editingObservation = null;
    this.observationForm = this.createDefaultObservationForm();
    this.observationFormError = '';
    this.isObservationModalOpen = true;
  }

  closeObservationModal(): void {
    this.isObservationModalOpen = false;
    this.observationFormError = '';
    this.editingObservation = null;
  }

  editObservation(observation: Observation): void {
    this.editingObservation = observation;
    this.observationForm = {
      category: observation.category,
      severity: observation.severity,
      details: observation.details
    };
    this.observationFormError = '';
    this.isObservationModalOpen = true;
  }

  saveObservation(): void {
    const form = this.observationForm;
    if (!form.details.trim() || !form.category || !form.severity) {
      this.observationFormError = 'Enter the observation details and select a category and severity.';
      return;
    }

    const updatedObservation: Observation = {
      reference: this.editingObservation?.reference ??
        `OBS-${String(this.observations.length + 1).padStart(3, '0')}`,
      category: form.category,
      details: form.details.trim(),
      severity: form.severity,
      status: this.editingObservation?.status ?? 'Open'
    };
    if (this.editingObservation) {
      const index = this.observations.indexOf(this.editingObservation);
      if (index >= 0) {
        this.observations[index] = updatedObservation;
      }
    } else {
      this.observations.unshift(updatedObservation);
    }
    this.closeObservationModal();
  }

  deleteObservation(observation: Observation): void {
    if (this.confirmRecordDelete(`observation ${observation.reference}`)) {
      this.observations = this.observations.filter(current => current !== observation);
    }
  }

  // ====================================================
  // PUNCH LIST & HANDOVER
  // ====================================================

  snagItems: SnagItem[] = [];
  handoverCertificates: HandoverCertificate[] = [];

  get closedSnags(): number {
    return this.snagItems.filter(
      item => item.status === 'Closed'
    ).length;
  }

  addSnagItem(): void {
    this.editingSnagItem = null;
    this.snagForm = this.createDefaultSnagForm();
    this.snagFormError = '';
    this.isSnagModalOpen = true;
  }

  private createDefaultSnagForm(): {
    reference: string;
    location: string;
    description: string;
    responsibleParty: string;
  } {
    return {
      reference: `SNG-${527 + (this.snagItems?.length ?? 0)}`,
      location: 'الموقع العام - الدور الأرضي',
      description: '',
      responsibleParty: 'مقاول التشطيبات'
    };
  }

  closeSnagModal(): void {
    this.isSnagModalOpen = false;
    this.snagFormError = '';
    this.editingSnagItem = null;
  }

  editSnagItem(snag: SnagItem): void {
    this.editingSnagItem = snag;
    this.snagForm = {
      reference: snag.reference,
      location: snag.location,
      description: snag.description,
      responsibleParty: snag.responsibleParty
    };
    this.snagFormError = '';
    this.isSnagModalOpen = true;
  }

  saveSnagItem(): void {
    const form = this.snagForm;
    if (!form.reference.trim() || !form.description.trim() ||
        !form.location.trim() || !form.responsibleParty.trim()) {
      this.snagFormError = 'Complete the item code, location, description, and responsible party.';
      return;
    }

    const updatedSnag: SnagItem = {
      reference: form.reference.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      responsibleParty: form.responsibleParty.trim(),
      status: this.editingSnagItem?.status ?? 'Open'
    };
    if (this.editingSnagItem) {
      const index = this.snagItems.indexOf(this.editingSnagItem);
      if (index >= 0) {
        this.snagItems[index] = updatedSnag;
      }
    } else {
      this.snagItems.unshift(updatedSnag);
    }
    this.closeSnagModal();
  }

  deleteSnagItem(snag: SnagItem): void {
    if (this.confirmRecordDelete(`snag item ${snag.reference}`)) {
      this.snagItems = this.snagItems.filter(current => current !== snag);
    }
  }

  addHandoverCertificate(): void {
    this.editingHandoverCertificate = null;
    this.handoverCertificateForm = this.createDefaultHandoverCertificateForm();
    this.handoverCertificateFormError = '';
    this.isHandoverCertificateModalOpen = true;
  }

  private createDefaultHandoverCertificateForm(): HandoverCertificate {
    return {
      type: this.handoverCertificateTypes?.[0] ?? 'شهادة استلام ابتدائي',
      reference: `CERT-2026-${74 + (this.handoverCertificates?.length ?? 0)}`,
      notes: ''
    };
  }

  closeHandoverCertificateModal(): void {
    this.isHandoverCertificateModalOpen = false;
    this.handoverCertificateFormError = '';
    this.editingHandoverCertificate = null;
  }

  editHandoverCertificate(certificate: HandoverCertificate): void {
    this.editingHandoverCertificate = certificate;
    this.handoverCertificateForm = { ...certificate };
    this.handoverCertificateFormError = '';
    this.isHandoverCertificateModalOpen = true;
  }

  saveHandoverCertificate(): void {
    const form = this.handoverCertificateForm;
    if (!form.type.trim() || !form.reference.trim()) {
      this.handoverCertificateFormError = 'Select a certificate type and enter its certificate number.';
      return;
    }

    const updatedCertificate: HandoverCertificate = {
      type: form.type.trim(),
      reference: form.reference.trim(),
      notes: form.notes.trim()
    };
    if (this.editingHandoverCertificate) {
      const index = this.handoverCertificates.indexOf(this.editingHandoverCertificate);
      if (index >= 0) {
        this.handoverCertificates[index] = updatedCertificate;
      }
    } else {
      this.handoverCertificates.unshift(updatedCertificate);
    }
    this.closeHandoverCertificateModal();
  }

  deleteHandoverCertificate(certificate: HandoverCertificate): void {
    if (this.confirmRecordDelete(`handover certificate ${certificate.reference}`)) {
      this.handoverCertificates = this.handoverCertificates.filter(current => current !== certificate);
    }
  }

  editTeamMember(member: TeamMember): void {
    this.editProjectData();
    this.projectFormTab = 3;
    this.editingProjectTeamMemberIndex = this.teamMembers.indexOf(member);
  }

  deleteTeamMember(member: TeamMember): void {
    if (this.confirmRecordDelete(`team member "${member.name}"`)) {
      this.teamMembers = this.teamMembers.filter(current => current !== member);
    }
  }

  // ====================================================
  // GANTT SCHEDULE
  // ====================================================

  toggleCriticalPath = false;
  weightedScheduleProgress = 13;
  scheduleSearch = '';

  get filteredSchedulePhases(): SchedulePhase[] {
    const query = this.scheduleSearch.trim().toLowerCase();

    return this.schedulePhases
      .map(phase => ({
        ...phase,
        activities: phase.activities.filter(activity =>
          !query ||
          activity.code.toLowerCase().includes(query) ||
          activity.name.toLowerCase().includes(query)
        )
      }))
      .filter(phase => phase.activities.length > 0);
  }

  toggleActivityProgress(activity: ScheduleActivity): void {
    this.updateActivityProgress(activity, activity.progress === 100 ? 0 : 100);
  }

  private createDefaultScheduleActivityEditForm(): {
    phaseCode: string;
    code: string;
    titleArabic: string;
    name: string;
    status: ScheduleActivity['status'];
    startDate: string;
    endDate: string;
    actualStartDate: string;
    actualEndDate: string;
    progress: number;
    weight: number;
    critical: boolean;
    assigneeArabic: string;
    assignee: string;
    roleTitle: string;
  } {
    return {
      phaseCode: '',
      code: '',
      titleArabic: '',
      name: '',
      status: 'On Track',
      startDate: '',
      endDate: '',
      actualStartDate: '',
      actualEndDate: '',
      progress: 0,
      weight: 1,
      critical: false,
      assigneeArabic: '',
      assignee: '',
      roleTitle: ''
    };
  }

  editActivity(activity: ScheduleActivity): void {
    const phase = this.schedulePhases.find(item =>
      item.activities.includes(activity)
    );
    this.editingScheduleActivity = activity;
    this.scheduleActivityEditForm = {
      phaseCode: phase?.code ?? '',
      code: activity.code,
      titleArabic: activity.titleArabic ?? '',
      name: activity.name,
      status: activity.status,
      startDate: activity.startDate,
      endDate: activity.endDate,
      actualStartDate: activity.actualStartDate ?? '',
      actualEndDate: activity.actualEndDate ?? '',
      progress: activity.progress,
      weight: activity.weight,
      critical: activity.critical === true,
      assigneeArabic: activity.assigneeArabic ?? '',
      assignee: activity.assignee,
      roleTitle: activity.roleTitle ?? ''
    };
    this.scheduleActivityEditError = '';
    this.isScheduleActivityEditOpen = true;
  }

  closeScheduleActivityEdit(): void {
    this.isScheduleActivityEditOpen = false;
    this.editingScheduleActivity = null;
    this.scheduleActivityEditError = '';
  }

  saveScheduleActivityEdit(): void {
    const activity = this.editingScheduleActivity;
    const form = this.scheduleActivityEditForm;
    const progress = Number(form.progress);
    const weight = Number(form.weight);
    if (!activity || !form.phaseCode || !form.code.trim() ||
        !form.name.trim() ||
        !form.startDate || !form.endDate ||
        form.endDate < form.startDate ||
        !Number.isFinite(progress) || progress < 0 || progress > 100 ||
        !Number.isFinite(weight) || weight <= 0) {
      this.scheduleActivityEditError = 'Complete required fields and enter valid dates, progress, and weight.';
      return;
    }

    const destinationPhase = this.schedulePhases.find(
      phase => phase.code === form.phaseCode
    );
    if (!destinationPhase) {
      this.scheduleActivityEditError = 'Select a valid schedule phase.';
      return;
    }

    const originalPhase = this.schedulePhases.find(phase =>
      phase.activities.includes(activity)
    );
    if (!originalPhase) {
      this.scheduleActivityEditError = 'The activity is no longer in the schedule.';
      return;
    }

    if (originalPhase !== destinationPhase) {
      originalPhase.activities = originalPhase.activities.filter(
        item => item !== activity
      );
      destinationPhase.activities.push(activity);
    }

    activity.code = form.code.trim();
    activity.titleArabic = form.titleArabic.trim();
    activity.name = form.name.trim();
    activity.status = form.status;
    activity.startDate = form.startDate;
    activity.endDate = form.endDate;
    activity.actualStartDate = form.actualStartDate || undefined;
    activity.actualEndDate = form.actualEndDate || undefined;
    activity.duration = this.scheduleDuration(form.startDate, form.endDate);
    activity.progress = progress;
    activity.weight = weight;
    activity.critical = form.critical;
    activity.assigneeArabic = form.assigneeArabic.trim() || undefined;
    activity.assignee = form.assignee.trim() || 'Project Team';
    activity.roleTitle = form.roleTitle.trim() || undefined;
    this.updateScheduleProgress();
    this.closeScheduleActivityEdit();
  }

  private scheduleDuration(start: string, end: string): number {
    const startDate = new Date(`${start}T00:00:00Z`);
    const endDate = new Date(`${end}T00:00:00Z`);
    return Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  }

  addActivity(): void {
    const phase = this.schedulePhases[0];
    this.scheduleActivityAddForm = {
      phaseCode: phase?.code ?? '',
      code: this.nextScheduleActivityCode(phase),
      weight: 5,
      name: '',
      startDate: '2026-09-01',
      endDate: '2026-10-01'
    };
    this.scheduleActivityAddError = '';
    this.isScheduleActivityAddOpen = true;
  }

  updateNewActivityPhase(): void {
    const phase = this.schedulePhases.find(
      item => item.code === this.scheduleActivityAddForm.phaseCode
    );
    this.scheduleActivityAddForm.code = this.nextScheduleActivityCode(phase);
  }

  private nextScheduleActivityCode(phase?: SchedulePhase): string {
    if (!phase) {
      return '';
    }
    const phaseNumber = this.schedulePhases.indexOf(phase) + 1;
    const nextNumber = phase.activities.reduce((max, activity) => {
      const codeParts = activity.code.split('.');
      const number = Number(codeParts[1]);
      return codeParts[0] === String(phaseNumber) && Number.isFinite(number)
        ? Math.max(max, number)
        : max;
    }, 0) + 1;
    return `${phaseNumber}.${nextNumber}`;
  }

  closeScheduleActivityAdd(): void {
    this.isScheduleActivityAddOpen = false;
    this.scheduleActivityAddError = '';
  }

  saveScheduleActivityAdd(): void {
    const form = this.scheduleActivityAddForm;
    const phase = this.schedulePhases.find(item => item.code === form.phaseCode);
    const weight = Number(form.weight);
    if (!phase || !form.code.trim() || !form.name.trim() ||
        !form.startDate || !form.endDate || form.endDate < form.startDate ||
        !Number.isFinite(weight) || weight <= 0) {
      this.scheduleActivityAddError = 'Complete all fields and enter valid dates and a weight greater than zero.';
      return;
    }

    phase.activities.push({
      code: form.code.trim(),
      name: form.name.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      duration: this.scheduleDuration(form.startDate, form.endDate),
      dependency: '-',
      assignee: 'Project Team',
      weight,
      progress: 0,
      status: 'On Track',
      critical: false
    });
    this.updateScheduleProgress();
    this.closeScheduleActivityAdd();
  }

  deleteEditingActivity(): void {
    const activity = this.editingScheduleActivity;
    if (!activity) {
      this.scheduleActivityEditError = 'The activity is no longer in the schedule.';
      return;
    }
    const phase = this.schedulePhases.find(item =>
      item.activities.includes(activity)
    );
    if (!phase) {
      this.scheduleActivityEditError = 'The activity is no longer in the schedule.';
      return;
    }
    if (!window.confirm(`Delete activity "${activity.name}"?`)) {
      return;
    }
    phase.activities = phase.activities.filter(item => item !== activity);
    this.updateScheduleProgress();
    this.closeScheduleActivityEdit();
  }

  deleteActivity(phase: SchedulePhase, activity: ScheduleActivity): void {
    if (!window.confirm(`Delete activity "${activity.name}"?`)) {
      return;
    }

    phase.activities = phase.activities.filter(item => item !== activity);
    this.updateScheduleProgress();
  }

  private updateScheduleProgress(): void {
    const activities = this.schedulePhases.flatMap(phase => phase.activities);
    const totalWeight = activities.reduce((sum, item) => sum + item.weight, 0);
    const completedWeight = activities.reduce(
      (sum, item) => sum + item.progress * item.weight,
      0
    );

    this.weightedScheduleProgress = totalWeight === 0
      ? 0
      : Math.round(completedWeight / totalWeight);

    this.schedulePhases.forEach(phase => {
      const phaseWeight = phase.activities.reduce(
        (sum, item) => sum + item.weight,
        0
      );
      const progressWeight = phase.activities.reduce(
        (sum, item) => sum + item.progress * item.weight,
        0
      );

      phase.progress = phaseWeight === 0
        ? 0
        : Math.round(progressWeight / phaseWeight);
    });
    this.persistDatabaseState();
  }

  schedulePhases: SchedulePhase[] = [
    {
      code: 'PH-100',
      name: 'Phase 1: Mobilization & Site Setup',
      weight: 15,
      progress: 100,
      activities: [
        {
          code: '1.1',
          name: 'Site Handover, Fencing & Permits Issue',
          titleArabic: 'استلام الموقع وتسوير المحيط وإصدار التصاريح',
          startDate: '2026-05-01',
          endDate: '2026-05-20',
          actualStartDate: '2026-05-01',
          actualEndDate: '2026-05-18',
          duration: 20,
          dependency: '-',
          assignee: 'Eng. Fahad Al-Otaibi',
          assigneeArabic: 'م. فهد العتيبي',
          roleTitle: 'Project Manager',
          weight: 5,
          progress: 100,
          status: 'Completed',
          critical: true
        },
        {
          code: '1.2',
          name: 'Temporary Utilities & Power Hookup',
          titleArabic: 'توصيل الخدمات المؤقتة والطاقة الكهربائية للموقع',
          startDate: '2026-05-15',
          endDate: '2026-06-05',
          actualStartDate: '2026-05-15',
          actualEndDate: '2026-06-04',
          duration: 21,
          dependency: 'FS',
          assignee: 'Eng. Tariq Al-Jameel',
          assigneeArabic: 'م. طارق الجميل',
          roleTitle: 'Utilities Engineer',
          weight: 10,
          progress: 100,
          status: 'Completed',
          critical: true
        }
      ]
    },
    {
      code: 'PH-200',
      name: 'Phase 2: Excavation & Concrete Foundations',
      weight: 35,
      progress: 75,
      activities: [
        {
          code: '2.1',
          name: 'Deep Excavation & Soil Shoring',
          titleArabic: 'أعمال الحفر العميق وتدعيم جوانب التربة',
          startDate: '2026-06-01',
          endDate: '2026-07-15',
          actualStartDate: '2026-06-02',
          actualEndDate: '2026-07-14',
          duration: 45,
          dependency: 'FS',
          assignee: 'Eng. Khalid Mansour',
          assigneeArabic: 'م. خالد منصور',
          roleTitle: 'Earthworks Engineer',
          weight: 15,
          progress: 100,
          status: 'Completed',
          critical: true
        },
        {
          code: '2.2',
          name: 'Raft Foundation Concrete Pouring',
          titleArabic: 'صب الخرسانة المسلحة للأساس الحصيري',
          startDate: '2026-07-10',
          endDate: '2026-08-30',
          actualStartDate: '2026-07-10',
          duration: 50,
          dependency: 'FS',
          assignee: 'Eng. Sara Al-Hassan',
          assigneeArabic: 'م. سارة الحسن',
          roleTitle: 'Concrete Works Engineer',
          weight: 20,
          progress: 65,
          status: 'At Risk',
          critical: true
        }
      ]
    },
    {
      code: 'PH-300',
      name: 'Phase 3: Structural Framing & Columns',
      weight: 30,
      progress: 20,
      activities: [
        {
          code: '3.1',
          name: 'Precast Column & Beams Installation',
          titleArabic: 'تركيب الأعمدة والكمرات مسبقة الصب',
          startDate: '2026-08-25',
          endDate: '2026-10-30',
          actualStartDate: '2026-08-26',
          duration: 65,
          dependency: '2.2',
          assignee: 'Eng. Saeed Al-Zahrani',
          assigneeArabic: 'م. سعيد الزهراني',
          roleTitle: 'Structural Engineer',
          weight: 18,
          progress: 20,
          status: 'On Track',
          critical: true
        },
        {
          code: '3.2',
          name: 'Hollow-Core Slab Deck Erection',
          titleArabic: 'تركيب بلاطات الأسقف مسبقة الصب ذات التجاويف',
          startDate: '2026-10-15',
          endDate: '2026-12-15',
          duration: 60,
          dependency: 'SS',
          assignee: 'Eng. Ahmed Abbas',
          assigneeArabic: 'م. أحمد عباس',
          roleTitle: 'Precast Installation Engineer',
          weight: 12,
          progress: 0,
          status: 'On Track',
          critical: false
        }
      ]
    },
    {
      code: 'PH-400',
      name: 'Phase 4: MEP Rough-ins & Finishes',
      weight: 20,
      progress: 0,
      activities: [
        {
          code: '4.1',
          name: 'HVAC, Electrical & Plumbing Rough-Ins',
          titleArabic: 'تنفيذ التمديدات الأولية للتكييف والكهرباء والسباكة',
          startDate: '2026-12-01',
          endDate: '2027-02-28',
          duration: 90,
          dependency: 'FS',
          assignee: 'Eng. Abdullah Al-Qahtani',
          assigneeArabic: 'م. عبدالله القحطاني',
          roleTitle: 'MEP Engineer',
          weight: 12,
          progress: 0,
          status: 'On Track',
          critical: true
        },
        {
          code: '4.2',
          name: 'Final Testing, Commissioning & Handover',
          titleArabic: 'الفحوصات النهائية والتشغيل وتسليم المشروع',
          startDate: '2027-03-01',
          endDate: '2027-03-30',
          duration: 30,
          dependency: 'FS',
          assignee: 'Eng. Fahad Al-Otaibi',
          assigneeArabic: 'م. فهد العتيبي',
          roleTitle: 'Commissioning Manager',
          weight: 8,
          progress: 0,
          status: 'On Track',
          critical: true
        }
      ]
    }
  ];

  toggleCriticalPathView(): void {
    this.toggleCriticalPath = !this.toggleCriticalPath;
    this.savePreference(
      this.criticalPathPreferenceKey(this.selectedProjectId),
      String(this.toggleCriticalPath)
    );
  }

  private loadCriticalPathPreference(): void {
    this.toggleCriticalPath =
      this.appPreferences[this.criticalPathPreferenceKey(this.selectedProjectId)] === 'true';
  }

  private criticalPathPreferenceKey(projectCode: string): string {
    return `construction-sites.critical-path.${projectCode}`;
  }

  updateActivityProgress(
    activity: ScheduleActivity,
    value: number | string
  ): void {
    const progress = Number(value);

    if (!Number.isFinite(progress)) {
      return;
    }

    activity.progress = Math.max(
      0,
      Math.min(100, progress)
    );

    activity.status =
      activity.progress === 100
        ? 'Completed'
        : activity.progress < 30
          ? 'At Risk'
          : 'On Track';

    this.schedulePhases.forEach(phase => {
      const totalWeight = phase.activities.reduce(
        (sum, item) => sum + item.weight,
        0
      );

      const completedWeight = phase.activities.reduce(
        (sum, item) => sum + item.progress * item.weight,
        0
      );

      phase.progress = totalWeight === 0
        ? 0
        : Math.round(completedWeight / totalWeight);
    });

    const activities = this.schedulePhases.flatMap(
      phase => phase.activities
    );
    const totalWeight = activities.reduce(
      (sum, item) => sum + item.weight,
      0
    );
    const completedWeight = activities.reduce(
      (sum, item) => sum + item.progress * item.weight,
      0
    );

    this.weightedScheduleProgress = totalWeight === 0
      ? 0
      : Math.round(completedWeight / totalWeight);
    this.persistDatabaseState();
  }

  exportSchedule(): void {
    const rows: (string | number)[][] = [[
      'Phase Code',
      'Phase',
      'Activity Code',
      'Activity Name',
      'Start',
      'End',
      'Duration',
      'Dependency',
      'Assignee',
      'Weight %',
      'Progress %',
      'Status',
      'Critical Path'
    ]];

    this.filteredSchedulePhases.forEach(phase => {
      phase.activities.forEach(activity => {
        rows.push([
          phase.code,
          phase.name,
          activity.code,
          activity.name,
          activity.startDate,
          activity.endDate,
          activity.duration,
          activity.dependency,
          activity.assignee,
          activity.weight,
          activity.progress,
          activity.status,
          activity.critical ? 'Yes' : 'No'
        ]);
      });
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 12 }, { wch: 42 }, { wch: 14 }, { wch: 48 },
      { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 14 },
      { wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 16 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Project Schedule');
    XLSX.writeFile(workbook, 'basmat-project-schedule.xlsx');
  }

  // ====================================================
  // DAILY SITE REPORTS
  // ====================================================

  report: DailyReport = {
    reference: 'DR-20261101',
    date: '2026-11-01',
    project: 'Al-Mamar Premium Residential Towers',
    preparedBy: 'Eng. Tariq Al-Jameel',
    temperature: 38,
    windSpeed: 14,
    weather: 'Sunny',
    workforce: 42,

    equipment: [
      { name: '52m Boom Concrete Pump', hours: 8, status: 'Operational' },
      { name: '8-Ton Tower Crane', hours: 10, status: 'Operational' },
      { name: 'Heavy Excavator', hours: 3, status: 'Maintenance' }
    ],

    materials: [
      { name: 'C50 Ready-Mix Concrete', quantity: '280 م³', supplier: 'Al-Mamar ReadyMix', status: 'Passed' },
      { name: '16mm SABIC Rebar', quantity: '45 طن', supplier: 'SABIC Steel', status: 'Passed' }
    ],

    workforceBreakdown: [
      { role: 'Civil & Concrete', count: 18 },
      { role: 'Rebar Steel Fixers', count: 12 },
      { role: 'Electrical & MEP', count: 8 },
      { role: 'Safety & Foremen', count: 4 }
    ],

    executedWorks: [
      {
        description: 'Reinforced concrete pour for main raft foundation',
        zone: 'Zone A',
        quantity: '280 م³',
        progress: 85
      },
      {
        description: 'Rebar cage assembly for precast columns',
        zone: 'Zone B2',
        quantity: 'أعمدة 14',
        progress: 60
      }
    ],

    consultantNote:
      'Ensure continuous water curing for 7 days',

    nextDayPlan:
      'Complete formwork stripping, service pump, and mobilize for next pour'
  };

  reportStatus: 'Submitted' | 'Approved' | 'Rejected' = 'Submitted';

  get currentTime(): string {
    return new Date().toLocaleTimeString();
  }

  approveReport(): void {
    if (this.reportStatus !== 'Submitted') {
      return;
    }

    this.reportStatus = 'Approved';
  }

  rejectReport(): void {
    if (this.reportStatus !== 'Submitted') {
      return;
    }

    this.reportStatus = 'Rejected';
  }

  // ====================================================
  // SHARED DOWNLOAD HELPER
  // ====================================================

  private downloadTextFile(
    content: string,
    filename: string,
    mimeType = 'text/plain;charset=utf-8'
  ): void {
    const blob = new Blob(
      [content],
      { type: mimeType }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
  }
}
