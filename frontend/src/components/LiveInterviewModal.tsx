import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  Save,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { API_HOST } from '../api';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { NativeSelect } from './ui/native-select';
import { Textarea } from './ui/textarea';
import useToast from '../hooks/useToast';
import {
  hrLifecycleApi,
  type CandidateRecord,
  type CandidateStage,
} from '../services/hrLifecycleApi';

interface P2DictItem {
  id: number;
  code: string;
  groupCode: string;
  name: string;
  definition: string;
  levels: Array<{ level: number; title: string; concept: string; behaviors?: string[] }>;
}

interface ScoreRow {
  code: string;
  name: string;
  groupCode: string;
  targetLevel: number;
  assessedLevel: number;
  weight: number;
  note: string;
}

interface Props {
  candidate: CandidateRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}

export default function LiveInterviewModal({
  candidate,
  open,
  onOpenChange,
  onSaved,
}: Props) {
  const { showToast } = useToast();
  const [dictionary, setDictionary] = useState<P2DictItem[]>([]);
  const [rows, setRows] = useState<ScoreRow[]>([]);
  const [addCompCode, setAddCompCode] = useState('');
  const [recommendedP2Level, setRecommendedP2Level] = useState('');
  const [offeredSalary, setOfferedSalary] = useState('');
  const [interviewNotes, setInterviewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !candidate) return;
    let active = true;
    hrLifecycleApi
      .listP2Competencies(candidate.positionCode || undefined)
      .then((res) => {
        if (!active) return;
        const dict = res.dictionary || [];
        setDictionary(dict);

        // If candidate already has saved P2 preliminary scores, load them!
        if (candidate.p2PreliminaryScores?.items?.length) {
          setRows(
            candidate.p2PreliminaryScores.items.map((it) => ({
              code: it.code,
              name: it.name,
              groupCode: it.groupCode || '',
              targetLevel: it.targetLevel ?? 3,
              assessedLevel: it.assessedLevel ?? 0,
              weight: it.weight ?? 1,
              note: it.note || '',
            })),
          );
          setRecommendedP2Level(candidate.p2PreliminaryScores.recommendedP2Level || '');
        } else if (res.positionCompetencies?.length > 0) {
          // Preload position's mapped P2 competencies
          const dictMap = new Map(dict.map((d) => [d.code, d]));
          setRows(
            res.positionCompetencies.map((pc) => {
              const meta = dictMap.get(pc.competencyCode);
              return {
                code: pc.competencyCode,
                name: meta?.name || pc.competencyCode,
                groupCode: meta?.groupCode || '',
                targetLevel: pc.targetLevel || 3,
                assessedLevel: 0,
                weight: pc.weight || 1,
                note: '',
              };
            }),
          );
          setRecommendedP2Level('');
        } else {
          // Pick 5 representative core competencies from company dictionary (up to 2 KT, 2 KN, 1 TD)
          const picks: P2DictItem[] = [];
          for (const grp of ['KT', 'KN', 'TD', 'NL']) {
            const matched = dict.filter((d) => d.groupCode.toUpperCase().startsWith(grp));
            for (const m of matched.slice(0, grp === 'TD' ? 1 : 2)) {
              if (picks.length < 5 && !picks.some((p) => p.code === m.code)) picks.push(m);
            }
          }
          if (picks.length === 0) picks.push(...dict.slice(0, 5));
          setRows(
            picks.map((d) => ({
              code: d.code,
              name: d.name,
              groupCode: d.groupCode,
              targetLevel: 3,
              assessedLevel: 0,
              weight: 1,
              note: '',
            })),
          );
          setRecommendedP2Level('');
        }

        setOfferedSalary(
          candidate.offeredSalary != null
            ? String(candidate.offeredSalary)
            : candidate.expectedSalary != null
              ? String(candidate.expectedSalary)
              : '',
        );
        setInterviewNotes(candidate.interviewNotes || '');
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [open, candidate]);

  const dictByCode = useMemo(() => new Map(dictionary.map((d) => [d.code, d])), [dictionary]);

  const summary = useMemo(() => {
    let wSum = 0;
    let wTotal = 0;
    let scoredCount = 0;
    for (const r of rows) {
      if (r.assessedLevel > 0) {
        wSum += r.assessedLevel * (r.weight || 1);
        wTotal += r.weight || 1;
        scoredCount++;
      }
    }
    const avg = wTotal > 0 ? Number((wSum / wTotal).toFixed(2)) : 0;
    const score100 = wTotal > 0 ? Math.round((avg / 5) * 100) : 0;
    return { avg, score100, scoredCount };
  }, [rows]);

  const handleAddCompetency = () => {
    if (!addCompCode) return;
    if (rows.some((r) => r.code === addCompCode)) {
      showToast('Năng lực này đã có trong bảng chấm.', 'error');
      return;
    }
    const meta = dictByCode.get(addCompCode);
    if (!meta) return;
    setRows((prev) => [
      ...prev,
      {
        code: meta.code,
        name: meta.name,
        groupCode: meta.groupCode,
        targetLevel: 3,
        assessedLevel: 0,
        weight: 1,
        note: '',
      },
    ]);
    setAddCompCode('');
  };

  const updateRow = (idx: number, patch: Partial<ScoreRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (nextStage: CandidateStage) => {
    if (!candidate) return;
    setSaving(true);
    try {
      await hrLifecycleApi.saveLiveInterviewEvaluation(candidate.id, {
        items: rows,
        recommendedP2Level: recommendedP2Level.trim() || null,
        interviewNotes: interviewNotes.trim() || null,
        offeredSalary: offeredSalary ? Number(offeredSalary) : null,
        nextStage,
      });
      showToast(
        nextStage === 'OFFER'
          ? `Đã chấm P2 (${summary.score100}/100) & chuyển ${candidate.fullName} sang Đề nghị nhận việc (Offer)!`
          : nextStage === 'REJECTED'
            ? 'Đã lưu kết quả phỏng vấn (Không đạt).'
            : 'Đã lưu nháp bảng chấm P2 sơ bộ.',
        'success',
      );
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu đánh giá phỏng vấn.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!candidate) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden p-0 sm:max-w-6xl">
        <DialogHeader className="border-b border-border bg-muted/40 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <Award className="size-5 text-primary" />
                Phỏng vấn Trực tiếp & Chấm Năng lực P2 Sơ bộ (Paperless)
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Ứng viên: <strong>{candidate.fullName}</strong> ({candidate.candidateCode}) • Vị trí:{' '}
                <strong>{candidate.appliedPositionTitle || '—'}</strong>
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-primary/10 text-primary hover:bg-primary/10 text-sm px-3 py-1">
                P2 TB: {summary.avg}/5.0 ({summary.score100}/100 điểm)
              </Badge>
            </div>
          </div>
        </DialogHeader>

        {/* 2-Column Paperless Workspace */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border overflow-hidden lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* LEFT COLUMN: Candidate Info, CV & Job Description (JD) */}
          <div className="space-y-4 overflow-y-auto p-5 lg:col-span-5">
            <div className="rounded-xl border border-border bg-card p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-foreground">{candidate.fullName}</span>
                {candidate.cvFileUrl && (
                  <a
                    href={`${API_HOST}${candidate.cvFileUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <ExternalLink className="size-3.5" /> Mở CV gốc
                  </a>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-muted-foreground">
                <div>SĐT: <strong className="text-foreground">{candidate.phone || '—'}</strong></div>
                <div>Email: <strong className="text-foreground">{candidate.email || '—'}</strong></div>
                <div>Trình độ: <strong className="text-foreground">{candidate.educationLevel || '—'}</strong></div>
                <div>Kinh nghiệm: <strong className="text-foreground">{candidate.experienceYears != null ? `${candidate.experienceYears} năm` : '—'}</strong></div>
                <div className="col-span-2">
                  Lương mong muốn:{' '}
                  <strong className="text-foreground">
                    {candidate.expectedSalary ? `${candidate.expectedSalary.toLocaleString('vi-VN')}đ` : '—'}
                  </strong>
                </div>
              </div>
              {(candidate.interviewDate || candidate.interviewLocation || candidate.interviewerName) && (
                <div className="mt-2 space-y-1 border-t border-border pt-2 text-muted-foreground">
                  {candidate.interviewDate && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="size-3.5 text-primary" />
                      Lịch PV: <strong className="text-foreground">{candidate.interviewDate.slice(0, 16).replace('T', ' ')}</strong>
                    </div>
                  )}
                  {candidate.interviewLocation && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-primary" />
                      Địa điểm / Link: <strong className="text-foreground">{candidate.interviewLocation}</strong>
                    </div>
                  )}
                  {candidate.interviewerName && (
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="size-3.5 text-primary" />
                      Người PV: <strong className="text-foreground">{candidate.interviewerName}</strong>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Job Description (JD) */}
            <div className="rounded-xl border border-border bg-card p-3.5">
              <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Briefcase className="size-4 text-primary" />
                Mô tả công việc (JD) & Yêu cầu vị trí
              </div>
              {(candidate.requestEducationLevel || candidate.requestExperience) && (
                <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
                  {candidate.requestEducationLevel && (
                    <Badge variant="outline">Yêu cầu: {candidate.requestEducationLevel}</Badge>
                  )}
                  {candidate.requestExperience && (
                    <Badge variant="outline">KN: {candidate.requestExperience}</Badge>
                  )}
                </div>
              )}
              {candidate.jobDescription ? (
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {candidate.jobDescription}
                </div>
              ) : (
                <div className="rounded-md bg-muted/50 p-3 text-xs italic text-muted-foreground">
                  Chưa có Mô tả công việc chi tiết trên Đề nghị tuyển dụng / Vị trí này. Bạn có thể bổ sung JD ở bước Hẹn phỏng vấn hoặc Sơ đồ Vị trí.
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Preliminary P2 Competency Scorecard */}
          <div className="space-y-4 overflow-y-auto p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <FileText className="size-4 text-primary" />
                Bảng chấm Năng lực P2 sơ bộ ({summary.scoredCount}/{rows.length} tiêu chí đã chấm)
              </div>
              <div className="flex items-center gap-1.5">
                <NativeSelect
                  className="h-8 w-56 text-xs"
                  value={addCompCode}
                  onChange={(e) => setAddCompCode(e.target.value)}
                >
                  <option value="">+ Thêm năng lực từ Từ điển P2...</option>
                  {dictionary.map((d) => (
                    <option key={d.code} value={d.code}>
                      [{d.code}] {d.name}
                    </option>
                  ))}
                </NativeSelect>
                <Button size="sm" variant="outline" className="h-8" onClick={handleAddCompetency}>
                  <Plus className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="space-y-2.5">
              {rows.map((r, idx) => {
                const dictMeta = dictByCode.get(r.code);
                const selectedLvlMeta = dictMeta?.levels?.find((l) => l.level === r.assessedLevel);
                return (
                  <div
                    key={r.code}
                    className="rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                          <Badge variant="secondary" className="text-[10px]">
                            {r.code}
                          </Badge>
                          <span>{r.name}</span>
                        </div>
                        {dictMeta?.definition && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                            {dictMeta.definition}
                          </p>
                        )}
                      </div>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        className="size-6 text-muted-foreground hover:text-destructive"
                        onClick={() => removeRow(idx)}
                        title="Bỏ tiêu chí này"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>

                    {/* Level 1 -> 5 selector */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <span className="mr-1 text-xs text-muted-foreground">Mức P2:</span>
                        {[1, 2, 3, 4, 5].map((lvl) => {
                          const active = r.assessedLevel === lvl;
                          const lvlTitle = dictMeta?.levels?.find((l) => l.level === lvl)?.title || `Mức ${lvl}`;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => updateRow(idx, { assessedLevel: lvl })}
                              title={`Mức ${lvl}: ${lvlTitle}`}
                              className={`h-7 min-w-[34px] rounded-md border px-2 text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                  : 'border-border bg-background text-foreground hover:bg-muted'
                              }`}
                            >
                              L{lvl}
                            </button>
                          );
                        })}
                      </div>
                      <Input
                        value={r.note}
                        onChange={(e) => updateRow(idx, { note: e.target.value })}
                        placeholder="Ghi chú nhanh tiêu chí..."
                        className="h-7 max-w-[240px] text-xs"
                      />
                    </div>

                    {selectedLvlMeta && (
                      <div className="mt-2 rounded-md bg-primary/5 px-2.5 py-1.5 text-[11px] text-primary">
                        <strong>
                          Mức {selectedLvlMeta.level} — {selectedLvlMeta.title}:
                        </strong>{' '}
                        {selectedLvlMeta.concept}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Summary & Offer Recommendation */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Đề xuất Bậc P2 sơ bộ</Label>
                <Input
                  value={recommendedP2Level}
                  onChange={(e) => setRecommendedP2Level(e.target.value)}
                  placeholder="VD: Bậc P2.2 / Chuyên viên bậc 3"
                  className="bg-card"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Mức lương đề xuất (VNĐ)</Label>
                <Input
                  type="number"
                  value={offeredSalary}
                  onChange={(e) => setOfferedSalary(e.target.value)}
                  placeholder="VD: 15000000"
                  className="bg-card"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Nhận xét tổng hợp của Quản lý phỏng vấn</Label>
                <Textarea
                  rows={2}
                  value={interviewNotes}
                  onChange={(e) => setInterviewNotes(e.target.value)}
                  placeholder="Điểm mạnh, điểm cần đào tạo thêm trong thời gian thử việc..."
                  className="bg-card"
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-6 py-3 sm:justify-between">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-red-200 text-red-700 hover:bg-red-50"
              disabled={saving}
              onClick={() => void handleSave('REJECTED')}
            >
              <XCircle className="size-4 mr-1" />
              Không đạt
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => void handleSave('TALENT_POOL')}
            >
              Lưu kho tiềm năng
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => void handleSave('INTERVIEW')}
            >
              <Save className="size-4 mr-1" />
              Lưu nháp P2
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={saving}
              onClick={() => void handleSave('OFFER')}
            >
              <CheckCircle2 className="size-4 mr-1" />
              Đạt PV → Chuyển Offer
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
