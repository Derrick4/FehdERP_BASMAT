import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/services/auth.service';
import { AiAssistantComponent } from './ai-assistant.component';

describe('AiAssistantComponent', () => {
  let http: HttpTestingController;
  let currentRole: string;

  beforeEach(async () => {
    currentRole = 'ADMIN';
    await TestBed.configureTestingModule({
      imports: [AiAssistantComponent, HttpClientTestingModule],
      providers: [{
        provide: AuthService,
        useValue: { getUser: () => ({ email: 'admin@basmat.sa', role: currentRole }) }
      }]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('automatically sends a selected executive action prompt', () => {
    const fixture = TestBed.createComponent(AiAssistantComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const action = fixture.nativeElement.querySelector('.prompt-card') as HTMLButtonElement;
    action.click();
    fixture.detectChanges();

    const request = http.expectOne('http://localhost:8080/api/ai-assistant/chat');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.message).toBe(component.prompts[0].text);
    expect(component.draft).toBe('');
    expect(component.messages[0].text).toBe(component.prompts[0].text);
    request.flush({
      message: 'Tender summary ready.',
      provider: 'Gemini',
      model: 'configured-model',
      sources: [],
      dataSources: ['PostgreSQL tenders']
    });
    fixture.detectChanges();

    expect(component.prompts.length).toBeGreaterThanOrEqual(3);
    expect(fixture.nativeElement.querySelectorAll('.prompt-card').length).toBe(component.prompts.length);
    expect(fixture.nativeElement.querySelector('.chat-header h1').textContent)
      .toContain('ERP AI Decision Support Suite');
  });

  it('automatically sends a selected example prompt', () => {
    const fixture = TestBed.createComponent(AiAssistantComponent);
    fixture.detectChanges();

    const example = fixture.nativeElement.querySelector('.suggested-prompts button') as HTMLButtonElement;
    example.click();

    const request = http.expectOne('http://localhost:8080/api/ai-assistant/chat');
    expect(request.request.body.message)
      .toBe('Summarize the tender pipeline from the records available to my account.');
    request.flush({
      message: 'Tender pipeline summary.',
      provider: 'Gemini',
      model: 'configured-model',
      sources: [],
      dataSources: ['PostgreSQL tenders']
    });
  });

  it('sends an authenticated chat request, renders the response and displays provider metadata', () => {
    const fixture = TestBed.createComponent(AiAssistantComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.draft = 'Summarize saved invoices';
    component.sendMessage();

    const request = http.expectOne('http://localhost:8080/api/ai-assistant/chat');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.message).toBe('Summarize saved invoices');
    expect(request.request.body.history).toEqual([]);
    request.flush({
      message: '## Saved totals\n\n- **Actual:** SAR 100',
      provider: 'Gemini',
      model: 'configured-model',
      sources: [],
      dataSources: ['PostgreSQL invoices (aggregate only)']
    });
    fixture.detectChanges();

    expect(component.messages[1].text).toContain('Saved totals');
    expect(fixture.nativeElement.querySelector('.markdown-content h2').textContent).toBe('Saved totals');
    expect(fixture.nativeElement.querySelector('.response-meta').textContent).toContain('Gemini · configured-model');
    expect(fixture.nativeElement.querySelector('.response-meta').textContent).toContain('PostgreSQL invoices');
  });

  it('shows provider errors and retries the failed message', () => {
    const fixture = TestBed.createComponent(AiAssistantComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.draft = 'Review the tender pipeline';
    component.sendMessage();

    http.expectOne('http://localhost:8080/api/ai-assistant/chat')
      .flush({ message: 'Gemini quota limit reached.' }, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();

    expect(component.messages[1].failed).toBeTrue();
    expect(component.messages[1].text).toContain('Gemini quota limit reached');

    component.retryMessage(1);
    const retry = http.expectOne('http://localhost:8080/api/ai-assistant/chat');
    expect(retry.request.body.message).toBe('Review the tender pipeline');
    retry.flush({
      message: 'Available tenders: **2**.',
      provider: 'Gemini',
      model: 'fallback-model',
      sources: [],
      dataSources: ['PostgreSQL tenders']
    });
    fixture.detectChanges();

    expect(component.messages[1].failed).toBeUndefined();
    expect(component.messages[1].model).toBe('fallback-model');
  });

  it('renders Markdown as sanitized HTML rather than interpreting embedded markup', () => {
    const fixture = TestBed.createComponent(AiAssistantComponent);
    const component = fixture.componentInstance;

    const html = component.formatMarkdown(
      '# Summary\n\n| Item | Count |\n| --- | --- |\n| Tenders | 2 |\n\n<script>alert(1)</script>'
    );

    expect(html).toContain('<h1>Summary</h1>');
    expect(html).toContain('<table>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>');
  });

  it('disables assistant actions for roles without report access', async () => {
    currentRole = 'ENGINEER';
    const fixture = TestBed.createComponent(AiAssistantComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.canUseAssistant).toBeFalse();
    expect(fixture.nativeElement.querySelector('.access-notice')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.prompt-card').disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('#assistant-prompt').disabled).toBeTrue();
  });
});
