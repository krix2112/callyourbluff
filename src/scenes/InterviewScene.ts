import Phaser from 'phaser';
import { configurePixelScene, isDebugMode } from '../config/render';
import { CREW_BALANCE } from '../data/balance';
import { JUDGES, type JudgeProfile } from '../content/roster';
import { fetchJudgeQuestions, fetchJudgeVerdict, type JudgeInterviewQuestion } from '../systems/aiClient';
import { renderJudgePortraitDataUrl } from '../systems/art';
import { audio } from '../systems/audio';
import { wipeSceneTo } from '../systems/fx';
import { getActiveRun } from '../systems/runState';
import { makeButton, makePanel, makePortraitFrame, openOverlay, pal, UI_FONT } from '../ui/kit/uiKit';

interface InterviewData {
  judgeId?: JudgeProfile['id'];
  returnScene?: string;
}

export class InterviewScene extends Phaser.Scene {
  private overlay?: HTMLDivElement;

  constructor() { super('InterviewScene'); }

  create(data: InterviewData = {}): void {
    configurePixelScene(this);
    this.cameras.main.setBackgroundColor('#161326');
    audio.setMusicMood('judge');
    audio.play('judgeSting');

    const run = getActiveRun();
    const judge = JUDGES.find((j) => j.id === data.judgeId) ?? run.activeJudge ?? JUDGES[0]!;
    const returnScene = data.returnScene ?? 'HallScene';
    const c = pal();
    const cb = audio.getSettings().colorblindPalette;

    const ov = openOverlay(600);
    ov.style.background = 'transparent';
    this.overlay = ov;

    const panel = makePanel(20, c.gold);
    panel.style.width = 'min(840px, 95%)';
    panel.style.maxHeight = '94%';
    panel.style.overflow = 'auto';

    const top = document.createElement('div');
    top.style.cssText = 'display:grid;grid-template-columns:86px 1fr;gap:14px;align-items:center;margin-bottom:14px;';
    const portrait = makePortraitFrame(renderJudgePortraitDataUrl(judge, 80, cb), judge.name, c.gold, 80);
    const meta = document.createElement('div');
    const jTitle = document.createElement('h2');
    jTitle.textContent = `${judge.roleTitle.toUpperCase()} — ${judge.name.toUpperCase()}`;
    jTitle.style.cssText = `font-size:13px;color:${c.gold};margin:0 0 6px;`;
    const intro = document.createElement('div');
    intro.textContent = `"${judge.intro}"`;
    intro.style.cssText = `font-size:9px;color:${c.mint};line-height:1.5;`;
    meta.append(jTitle, intro);
    top.append(portrait, meta);

    const qBox = document.createElement('div');
    qBox.style.cssText = `background:${c.slateDark};border:3px solid ${c.silver};padding:12px;margin-bottom:12px;font-size:10px;line-height:1.6;color:${c.paper};min-height:48px;`;
    qBox.textContent = 'Judge is checking your Mistake Log...';

    const controls = document.createElement('div');
    controls.style.cssText = 'display:grid;gap:10px;';

    const verdictBox = document.createElement('div');
    verdictBox.style.cssText = `font-size:9px;line-height:1.6;padding:10px;background:${c.outline};border:2px solid ${c.slate};display:none;`;

    panel.append(top, qBox, controls, verdictBox);
    ov.append(panel);

    const mistakesSummary = run.mistakes.summarizeForJudge(4);
    let questions: JudgeInterviewQuestion[] = [];
    let qIndex = 0;

    const showQuestion = (): void => {
      verdictBox.style.display = 'none';
      controls.replaceChildren();
      const q = questions[qIndex];
      if (!q) {
        this.finish(returnScene);
        return;
      }
      qBox.textContent = `Q${qIndex + 1}/${questions.length} [${q.topic.toUpperCase()}]: ${q.text}`;

      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = CREW_BALANCE.judges.answerMaxChars;
      input.placeholder = 'Type your answer (max 120 chars)...';
      input.style.cssText = `box-sizing:border-box;width:100%;padding:10px;background:${c.outline};border:3px solid ${c.silver};color:${c.paper};font:10px ${UI_FONT};`;

      const submitAnswer = async (text: string, tactic: 'honest' | 'demo' | 'buzzword' | 'typed'): Promise<void> => {
        controls.querySelectorAll('button,input').forEach((el) => { (el as HTMLButtonElement | HTMLInputElement).disabled = true; });
        verdictBox.style.display = 'block';
        verdictBox.style.color = c.mint;
        verdictBox.textContent = 'Scoring against the rubric...';
        const v = await fetchJudgeVerdict(judge.roleTitle, run.problem, q.text, text, tactic, mistakesSummary, `${run.config.seed}-${run.judgeVisitsDone}-${qIndex}`);
        if (!this.scene.isActive() || !this.overlay) return;
        const delta = v.doesItWork + v.aiCraft + v.scopeSpeed + v.demoClarity;
        run.judgeVerdictPoints += delta;
        run.points = Math.max(0, run.points + Math.round(delta * 2.5));
        if (v.callout) run.judgeVisitCallouts.push(v.callout);
        const dbg = isDebugMode() ? ` [${v.source === 'ai' ? 'AI' : 'FALLBACK'}]` : '';

        verdictBox.style.color = delta >= 10 ? c.lime : delta >= 0 ? c.gold : c.coral;
        verdictBox.textContent = `${v.reaction}${dbg}\n`
          + `RUBRIC: Work ${v.doesItWork >= 0 ? '+' : ''}${v.doesItWork} | AI ${v.aiCraft >= 0 ? '+' : ''}${v.aiCraft} | Scope ${v.scopeSpeed >= 0 ? '+' : ''}${v.scopeSpeed} | Demo ${v.demoClarity >= 0 ? '+' : ''}${v.demoClarity}\n`
          + `CALLOUT: ${v.callout}\nTIP: ${v.tip}`;
        verdictBox.style.whiteSpace = 'pre-wrap';
        audio.play(delta >= 10 ? 'perfect' : delta < 0 ? 'error' : 'click');

        controls.replaceChildren(makeButton({
          label: qIndex + 1 < questions.length ? 'NEXT QUESTION >>' : 'BACK TO HALL >>',
          bg: c.forest, border: c.lime, fontSize: 10,
          onClick: () => { qIndex += 1; showQuestion(); },
        }));
      };

      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); void submitAnswer(input.value.trim(), 'typed'); }
      });

      const tactics = document.createElement('div');
      tactics.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
      tactics.append(
        makeButton({ label: 'SEND TYPED', bg: c.navy, border: c.mint, fontSize: 8, onClick: () => { if (input.value.trim()) void submitAnswer(input.value.trim(), 'typed'); } }),
        makeButton({ label: 'BE HONEST', bg: c.forest, border: c.lime, fontSize: 8, onClick: () => void submitAnswer('We hit a snag, documented the fallback, and focused on the working core.', 'honest') }),
        makeButton({ label: 'SHOW DEMO', bg: c.charcoal, border: c.gold, fontSize: 8, onClick: () => void submitAnswer('Here is the working flow running end-to-end with cached data.', 'demo') }),
        makeButton({ label: 'BUZZWORD', bg: c.plum, border: c.coral, fontSize: 8, onClick: () => void submitAnswer('Our synergistic agentic hyper-scale cloud mesh solves it!', 'buzzword') }),
      );

      controls.append(input, tactics);
    };

    void fetchJudgeQuestions(judge.roleTitle, run.problem, mistakesSummary, `${run.config.seed}-v${run.judgeVisitsDone}`).then((res) => {
      if (!this.scene.isActive() || !this.overlay) return;
      questions = res.questions.slice(0, CREW_BALANCE.judges.questionCount);
      showQuestion();
    });

    this.events.once('shutdown', () => {
      this.overlay?.remove();
      this.overlay = undefined;
    });
  }

  private finish(returnScene: string): void {
    audio.play('confirm');
    this.overlay?.remove();
    this.overlay = undefined;
    wipeSceneTo(this, returnScene);
  }
}
