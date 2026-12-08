import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  History,
  Palette,
  RefreshCw,
  Shield,
  Sparkles,
  Trees,
  Trophy,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { DepartmentTreeArtwork, PetArtwork } from '../components/PetArtwork';
import { apiGet, apiPatch, apiPost, thisMonthStr } from '../api';
import { useAuth } from '../context/AuthContext';

const RARITY_META = {
  common: { label: 'Phổ Thông', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  rare: { label: 'Hiếm (Bạc)', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  epic: { label: 'Cực Hiếm (Vàng)', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
};

const LEAGUE_META = {
  diamond: { label: 'Kim Cương', color: '#0284c7', bg: '#e0f2fe' },
  platinum: { label: 'Bạch Kim', color: '#6d28d9', bg: '#ede9fe' },
  gold: { label: 'Vàng', color: '#b45309', bg: '#fef3c7' },
  silver: { label: 'Bạc', color: '#475569', bg: '#f1f5f9' },
  bronze: { label: 'Đồng', color: '#9a3412', bg: '#ffedd5' },
};

const STAGE_LABELS = ['Quả Trứng', 'Linh Thú Nhí', 'Trưởng Thành', 'Huyền Thoại'];

const RESULT_META = {
  early: { label: 'Đến sớm', color: '#059669', bg: '#ecfdf5' },
  on_time: { label: 'Đúng giờ', color: '#047857', bg: '#d1fae5' },
  late: { label: 'Đi muộn', color: '#d97706', bg: '#fef3c7' },
  absent: { label: 'Vắng', color: '#dc2626', bg: '#fee2e2' },
  shielded: { label: 'Khiên bảo vệ', color: '#2563eb', bg: '#eff6ff' },
};

export default function PetGardenPage() {
  const { user } = useAuth();
  const { toasts, showToast } = useToast();

  const [month, setMonth] = useState(thisMonthStr());
  const [activeTab, setActiveTab] = useState('garden'); // garden | dex | leaderboard | history
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [garden, setGarden] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [deptFilter, setDeptFilter] = useState('');
  const [rarityFilter, setRarityFilter] = useState('all');

  // Customize modal
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editVariant, setEditVariant] = useState('');
  const [hatchedCelebration, setHatchedCelebration] = useState(null);

  const machineUserId = user?.machineUserId;

  const loadData = useCallback(
    async (forceSync = false) => {
      if (!machineUserId) {
        setLoading(false);
        return;
      }
      try {
        if (forceSync) setSyncing(true);
        else setLoading(true);

        const [meRes, lbRes] = await Promise.all([
          apiGet(
            `/api/v1/gamification/me?machineUserId=${machineUserId}&month=${month}${forceSync ? '&forceSync=1' : ''}`,
          ),
          apiGet(`/api/v1/gamification/leaderboard?month=${month}`),
        ]);
        setGarden(meRes);
        setLeaderboard(lbRes);
      } catch (err) {
        showToast(`Lỗi tải Vườn Thú: ${err.message}`, 'error');
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [machineUserId, month, showToast],
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleOpenChest = async (workDate) => {
    try {
      const res = await apiPost('/api/v1/gamification/open-chest', {
        machineUserId: Number(machineUserId),
        workDate,
      });
      showToast(res.message || 'Mở Rương Sáng Sớm thành công!', 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleClaimMilestone = async (milestoneIndex) => {
    try {
      const res = await apiPost('/api/v1/gamification/claim-milestone', {
        machineUserId: Number(machineUserId),
        monthPeriod: month,
        milestoneIndex,
      });
      showToast(res.message || 'Đã nhận thưởng mốc tháng!', 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleHatchEgg = async (eggType, useCoins) => {
    try {
      const res = await apiPost('/api/v1/gamification/hatch-egg', {
        machineUserId: Number(machineUserId),
        eggType,
        useCoins,
      });
      setHatchedCelebration(res.pet);
      showToast(res.message, 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleActivatePet = async (petId) => {
    try {
      await apiPost(`/api/v1/gamification/pets/${petId}/activate`, {
        machineUserId: Number(machineUserId),
      });
      showToast('Đã đưa linh thú lên Nhà Cây!', 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFeedOrRevive = async () => {
    if (!garden?.activePet?.id) return;
    try {
      const res = await apiPost(`/api/v1/gamification/pets/${garden.activePet.id}/feed-or-revive`, {
        machineUserId: Number(machineUserId),
      });
      showToast(res.message, 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openCustomize = () => {
    if (!garden?.activePet) return;
    setEditName(garden.activePet.customName || garden.activePet.speciesName);
    setEditVariant(garden.activePet.colorVariant);
    setCustomizeOpen(true);
  };

  const handleSaveCustomize = async (e) => {
    e.preventDefault();
    if (!garden?.activePet?.id) return;
    try {
      await apiPatch(`/api/v1/gamification/pets/${garden.activePet.id}`, {
        machineUserId: Number(machineUserId),
        customName: editName,
        colorVariant: editVariant,
      });
      setCustomizeOpen(false);
      showToast('Đã cập nhật diện mạo linh thú!', 'success');
      loadData(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const filteredIndividuals = useMemo(() => {
    const list = leaderboard?.individuals || [];
    if (!deptFilter) return list;
    return list.filter((i) => i.departmentName === deptFilter);
  }, [leaderboard, deptFilter]);

  const filteredDex = useMemo(() => {
    const list = garden?.petDex?.catalog || [];
    if (rarityFilter === 'all') return list;
    return list.filter((s) => s.rarity === rarityFilter);
  }, [garden, rarityFilter]);

  if (!machineUserId) {
    return (
      <div className="page" style={{ maxWidth: '920px', margin: '0 auto' }}>
        <PageHeader title="Vườn Thú & Thi Đua Chuyên Cần DKPharma" subtitle="Nuôi linh thú tự động từ Máy chấm công Ronald Jack & App GPS" />
        <div className="notice warn">
          Tài khoản hiện tại chưa được gắn <strong>Mã chấm công (machineUserId)</strong>. Vui lòng đăng nhập bằng tài khoản nhân viên có mã chấm công để mở Vườn Thú của bạn.
        </div>
      </div>
    );
  }

  const pet = garden?.activePet;
  const profile = garden?.profile;
  const mp = garden?.monthlyProgress;
  const rarityInfo = RARITY_META[pet?.rarity || 'common'];
  const expPct = pet ? Math.min(100, Math.round((pet.currentLevelExp / Math.max(1, pet.nextLevelExp)) * 100)) : 0;
  const hungerPct = pet ? Math.max(0, Math.min(100, Number(pet.hunger || 0))) : 0;

  return (
    <div className="page" style={{ maxWidth: '1120px', margin: '0 auto' }}>
      <Toast toasts={toasts} />

      <PageHeader
        title="Vườn Thú & Mùa Chuyên Cần DKPharma"
        subtitle={`${garden?.employee?.employeeName || user?.employeeName || ''} • ${garden?.employee?.departmentName || user?.departmentName || ''} • Tự động ghi nhận từ Máy Ronald Jack & App GPS`}
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="month"
              className="form-control"
              style={{ width: '155px', padding: '6px 10px', fontSize: '0.86rem' }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => loadData(true)}
              disabled={syncing}
            >
              <RefreshCw size={14} className={syncing ? 'spin' : ''} /> {syncing ? 'Đang đồng bộ...' : 'Đồng bộ chấm công'}
            </button>
          </div>
        }
      />

      {/* Thanh chỉ số nhanh của người chơi */}
      {profile && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div className="panel" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', background: 'linear-gradient(135deg,#fffbeb,#ffffff)', borderColor: '#fde68a' }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Coins size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#92400e', fontWeight: 600 }}>Xu (Lá Vàng)</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#b45309' }}>{profile.coins}</div>
            </div>
          </div>

          <div className="panel" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', background: 'linear-gradient(135deg,#ecfdf5,#ffffff)', borderColor: '#a7f3d0' }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: '#d1fae5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Flame size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#065f46', fontWeight: 600 }}>Đúng giờ tháng {month.slice(5)}</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#047857' }}>
                {mp?.onTimeDays ?? 0} <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#64748b' }}>/ {mp?.workingDaysCount ?? 22} ngày</span>
              </div>
            </div>
          </div>

          <div className="panel" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600 }}>Sổ Tay Linh Thú</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1d4ed8' }}>
                {garden?.petDex?.ownedCount ?? 0} / {garden?.petDex?.totalCount ?? 15}
              </div>
            </div>
          </div>

          <div className="panel" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: '#f5f3ff', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Gift size={20} />
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600 }}>Kho Trứng & Hồi sức</div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#334155' }}>
                🥈{profile.silverEggs} • 🥇{profile.goldEggs} • 🧪{profile.revivePotions}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tabs chuyển chế độ */}
      <div className="settings-tabs" style={{ marginBottom: '18px' }}>
        <button
          type="button"
          className={`btn ${activeTab === 'garden' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('garden')}
        >
          <Sparkles size={15} /> Vườn Thú & Mùa Tháng
          {(garden?.unopenedChests?.length || 0) > 0 && (
            <span className="badge-count" style={{ background: '#f59e0b', color: '#fff', marginLeft: 4 }}>
              {garden.unopenedChests.length}
            </span>
          )}
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'dex' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('dex')}
        >
          <BookOpen size={15} /> Sổ Tay 15 Linh Thú & Ấp Trứng
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'leaderboard' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('leaderboard')}
        >
          <Trophy size={15} /> Cây Cổ Thụ & Đua Top Tháng
        </button>
        <button
          type="button"
          className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={15} /> Nhật Ký Điểm Tháng
        </button>
      </div>

      {loading ? (
        <div className="panel" style={{ textAlign: 'center', padding: '48px' }}>
          Đang đồng bộ dữ liệu chấm công & đánh thức linh thú...
        </div>
      ) : (
        <>
          {/* ==================== TAB 1: VƯỜN THÚ & MÙA THÁNG ==================== */}
          {activeTab === 'garden' && pet && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: '18px' }}>
              {/* CỘT TRÁI: Sân khấu Nhà Cây & Linh Thú */}
              <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    background:
                      pet.status === 'hibernate'
                        ? 'linear-gradient(180deg, #e2e8f0 0%, #f8fafc 75%, #dcfce7 100%)'
                        : 'linear-gradient(180deg, #dbeafe 0%, #ecfdf5 68%, #bbf7d0 100%)',
                    padding: '22px 20px 18px',
                    position: 'relative',
                    textAlign: 'center',
                  }}
                >
                  {/* Badges góc trên */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: '20px',
                        background: rarityInfo.bg,
                        color: rarityInfo.color,
                        border: `1px solid ${rarityInfo.border}`,
                      }}
                    >
                      {rarityInfo.label} • Hệ {pet.elementLabel}
                    </span>
                    <span
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        padding: '3px 10px',
                        borderRadius: '20px',
                        background: '#ffffffcc',
                        color: '#065f46',
                        border: '1px solid #a7f3d0',
                      }}
                    >
                      {STAGE_LABELS[pet.stage] || 'Linh Thú'} • {pet.isHatched ? `Lv.${pet.level}` : 'Đang ấp'}
                    </span>
                  </div>

                  {/* Linh thú trung tâm */}
                  <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 6px' }}>
                    <PetArtwork
                      species={pet.species}
                      variant={pet.variant}
                      rarity={pet.rarity}
                      stage={pet.stage}
                      status={pet.status}
                      isHatched={pet.isHatched}
                      size={168}
                    />
                  </div>

                  <h3 style={{ margin: '4px 0 2px', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                    {pet.isHatched ? pet.customName : 'Quả Trứng Dược Thảo'}
                  </h3>
                  <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                    {pet.isHatched
                      ? `${pet.speciesName} (${pet.variant?.label}) — ${pet.tagline}`
                      : `Cần ${Math.max(0, 3 - (mp?.onTimeDays || 0))} ngày đi làm đúng giờ nữa để trứng nở!`}
                  </div>

                  {/* Trạng thái hôm nay */}
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'rgba(255,255,255,0.88)',
                      borderRadius: '12px',
                      padding: '8px 12px',
                      fontSize: '0.82rem',
                      color: '#334155',
                      border: '1px solid rgba(16,185,129,0.25)',
                    }}
                  >
                    {garden.todayEvent ? (
                      <span>
                        Hôm nay: <strong>{garden.todayEvent.note}</strong>
                        {garden.todayEvent.checkInTime ? ` (${garden.todayEvent.checkInTime})` : ''} • Nguồn:{' '}
                        <strong>
                          {garden.todayEvent.source === 'MOBILE_GPS'
                            ? 'App GPS'
                            : garden.todayEvent.source === 'LEAVE_SHIELD'
                              ? 'Khiên Nghỉ Phép'
                              : 'Máy Ronald Jack'}
                        </strong>
                      </span>
                    ) : (
                      <span>Hôm nay chưa ghi nhận lượt chấm công. Chấm đúng giờ để cho thú ăn nhé!</span>
                    )}
                  </div>
                </div>

                {/* Thanh Độ No, EXP & Nút hành động */}
                <div style={{ padding: '18px 20px' }}>
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Heart size={14} color="#ef4444" /> Độ No Sức Khỏe
                      </span>
                      <strong style={{ color: hungerPct >= 60 ? '#059669' : hungerPct > 0 ? '#d97706' : '#dc2626' }}>
                        {hungerPct} / 100 {pet.status === 'hibernate' ? '(Đang Ngủ Đông)' : ''}
                      </strong>
                    </div>
                    <div className="rate-bar" style={{ height: '10px', marginTop: 0 }}>
                      <div
                        style={{
                          width: `${hungerPct}%`,
                          height: '100%',
                          background: hungerPct >= 60 ? '#10b981' : hungerPct > 0 ? '#f59e0b' : '#ef4444',
                          transition: 'width 0.4s ease',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Sparkles size={14} color="#f59e0b" /> Kinh Nghiệm Tiến Hóa (EXP)
                      </span>
                      <strong>
                        {pet.currentLevelExp} / {pet.nextLevelExp} EXP
                      </strong>
                    </div>
                    <div className="rate-bar" style={{ height: '10px', marginTop: 0 }}>
                      <div
                        style={{
                          width: `${expPct}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, #3b82f6, #10b981)',
                          transition: 'width 0.4s ease',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleFeedOrRevive}
                      disabled={!pet.isHatched}
                      style={{ justifyContent: 'center' }}
                    >
                      {pet.status === 'hibernate'
                        ? profile.revivePotions > 0
                          ? '🧪 Hồi Sức (1 Bình)'
                          : '🧪 Hồi Sức (30 Xu)'
                        : '🍃 Cho Ăn Vặt (15 Xu)'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={openCustomize}
                      disabled={!pet.isHatched}
                      style={{ justifyContent: 'center' }}
                    >
                      <Palette size={15} /> Đổi Tên & Màu Lông
                    </button>
                  </div>
                </div>
              </div>

              {/* CỘT PHẢI: Rương Sáng Sớm + Mùa Chuyên Cần Tháng (5 Mốc) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* Rương Sáng Sớm */}
                {(garden?.unopenedChests?.length || 0) > 0 && (
                  <div
                    className="panel"
                    style={{
                      background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                      border: '2px solid #f59e0b',
                    }}
                  >
                    <div className="panel-title" style={{ color: '#92400e', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Gift size={18} /> Bạn có {garden.unopenedChests.length} Rương Sáng Sớm chưa mở!
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {garden.unopenedChests.map((c) => (
                        <div
                          key={c.workDate}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#ffffff',
                            padding: '10px 12px',
                            borderRadius: '10px',
                            border: '1px solid #fde68a',
                            gap: '10px',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                              🎁 Rương ngày {c.workDate}
                            </div>
                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                              Chấm vào lúc {c.checkInTime || '--'} • Ngẫu nhiên +5 đến +30 Xu
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ background: '#d97706', borderColor: '#d97706' }}
                            onClick={() => handleOpenChest(c.workDate)}
                          >
                            Mở Rương
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Mùa Chuyên Cần Tháng (5 Mốc) */}
                <div className="panel">
                  <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Calendar size={17} color="#059669" /> Mùa Chuyên Cần Tháng {month}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: '#059669', fontWeight: 700 }}>
                      Đã tích lũy: {mp?.onTimeDays || 0} ngày đúng giờ • +{mp?.monthlyCoinsEarned || 0} Xu
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px', fontSize: '0.8rem' }}>
                    <span className="badge" style={{ background: '#ecfdf5', color: '#047857' }}>Đến sớm: {mp?.earlyDays || 0}</span>
                    <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                      <Shield size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      Khiên nghỉ phép: {mp?.shieldedDays || 0}
                    </span>
                    <span className="badge" style={{ background: '#fef3c7', color: '#b45309' }}>Muộn: {mp?.lateDays || 0}</span>
                    <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c' }}>Vắng: {mp?.absentDays || 0}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {(mp?.milestones || []).map((m) => {
                      const pct = Math.min(100, Math.round(((mp?.onTimeDays || 0) / Math.max(1, m.targetDays)) * 100));
                      return (
                        <div
                          key={m.index}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '10px',
                            border: '1px solid',
                            borderColor: m.claimed ? '#bbf7d0' : m.unlocked ? '#f59e0b' : '#e2e8f0',
                            background: m.claimed ? '#f0fdf4' : m.unlocked ? '#fffbeb' : '#f8fafc',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>{m.title}</div>
                              <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                                Mục tiêu: <strong>{m.targetDays} ngày đúng giờ</strong> • Quà:{' '}
                                <strong style={{ color: '#b45309' }}>+{m.rewardCoins} Xu</strong>
                                {m.bonusItemLabel ? ` & ${m.bonusItemLabel}` : ''}
                              </div>
                            </div>
                            {m.claimed ? (
                              <span style={{ color: '#059669', fontWeight: 700, fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={15} /> Đã nhận
                              </span>
                            ) : m.unlocked ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                style={{ background: '#d97706', borderColor: '#d97706' }}
                                onClick={() => handleClaimMilestone(m.index)}
                              >
                                Nhận Quà!
                              </button>
                            ) : (
                              <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>{pct}%</span>
                            )}
                          </div>
                          {!m.claimed && (
                            <div className="rate-bar" style={{ height: '6px', marginTop: '6px' }}>
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: '100%',
                                  background: m.unlocked ? '#f59e0b' : '#10b981',
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: SỔ TAY 15 LINH THÚ & ẤP TRỨNG ==================== */}
          {activeTab === 'dex' && garden && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Lò Ấp Trứng */}
              <div className="panel">
                <div className="panel-title">🥚 Lò Ấp Trứng — Săn Trọn Bộ 15 Loài Linh Thú DKPharma</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
                  <div style={{ padding: '14px', borderRadius: '12px', border: '1px solid #a7f3d0', background: '#f0fdf4' }}>
                    <div style={{ fontWeight: 800, color: '#065f46', marginBottom: '4px' }}>🥚 Trứng Dược Thảo (6 loài Phổ Thông)</div>
                    <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '12px' }}>
                      Ưu tiên nở ra loài bạn chưa sở hữu trong Sổ Tay!
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleHatchEgg('common', true)}
                      style={{ width: '100%', justifyContent: 'center' }}
                    >
                      Mua &amp; Ấp Ngay ({garden.eggPrices?.common || 180} Xu)
                    </button>
                  </div>

                  <div style={{ padding: '14px', borderRadius: '12px', border: '1px solid #bfdbfe', background: '#eff6ff' }}>
                    <div style={{ fontWeight: 800, color: '#1d4ed8', marginBottom: '4px' }}>🥈 Trứng Bạc (5 loài Hiếm)</div>
                    <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '12px' }}>
                      Đang có trong kho: <strong>{profile.silverEggs} quả</strong> (Nhận miễn phí ở Mốc 4 tháng!)
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {profile.silverEggs > 0 && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, justifyContent: 'center', background: '#2563eb', borderColor: '#2563eb' }}
                          onClick={() => handleHatchEgg('silver', false)}
                        >
                          Ấp Trứng Kho
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1, justifyContent: 'center' }}
                        onClick={() => handleHatchEgg('silver', true)}
                      >
                        Mua ({garden.eggPrices?.silver || 350} Xu)
                      </button>
                    </div>
                  </div>

                  <div style={{ padding: '14px', borderRadius: '12px', border: '1px solid #fde68a', background: '#fffbeb' }}>
                    <div style={{ fontWeight: 800, color: '#b45309', marginBottom: '4px' }}>🥇 Trứng Vàng (4 loài Cực Hiếm)</div>
                    <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '12px' }}>
                      Đang có trong kho: <strong>{profile.goldEggs} quả</strong> (Nhận miễn phí ở Mốc 5 Chiến Thần!)
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {profile.goldEggs > 0 && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, justifyContent: 'center', background: '#d97706', borderColor: '#d97706' }}
                          onClick={() => handleHatchEgg('gold', false)}
                        >
                          Ấp Trứng Kho
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1, justifyContent: 'center' }}
                        onClick={() => handleHatchEgg('gold', true)}
                      >
                        Mua ({garden.eggPrices?.gold || 700} Xu)
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Linh thú đang sở hữu */}
              <div className="panel">
                <div className="panel-title">🐾 Linh Thú Bạn Đang Nuôi ({garden.pets.length})</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '12px' }}>
                  {garden.pets.map((p) => {
                    const isActive = p.id === pet?.id;
                    const rm = RARITY_META[p.rarity || 'common'];
                    return (
                      <div
                        key={p.id}
                        style={{
                          padding: '14px',
                          borderRadius: '12px',
                          border: isActive ? '2px solid #059669' : '1px solid #e2e8f0',
                          background: isActive ? '#f0fdf4' : '#ffffff',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'center' }}>
                          <PetArtwork
                            species={p.species}
                            variant={p.variant}
                            rarity={p.rarity}
                            stage={p.stage}
                            status={p.status}
                            isHatched={p.isHatched}
                            size={96}
                            animate={isActive}
                          />
                        </div>
                        <div style={{ fontWeight: 800, fontSize: '0.94rem', marginTop: '4px' }}>
                          {p.isHatched ? p.customName : 'Trứng Dược Thảo'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: rm.color, fontWeight: 700, marginBottom: '8px' }}>
                          {p.speciesName} • {p.isHatched ? `Lv.${p.level}` : 'Đang ấp'} • {p.variant?.label}
                        </div>
                        {isActive ? (
                          <span className="badge-status status-present" style={{ fontSize: '0.74rem' }}>
                            Đang ở Nhà Cây
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ width: '100%', justifyContent: 'center' }}
                            onClick={() => handleActivatePet(p.id)}
                          >
                            Đưa lên Nhà Cây
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Toàn bộ Sổ Tay 15 Loài */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span>📖 Sổ Tay Bộ Sưu Tập 15 Linh Thú ({garden.petDex.ownedCount}/15 loài)</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {['all', 'common', 'rare', 'epic'].map((rk) => (
                      <button
                        key={rk}
                        type="button"
                        className={`btn btn-sm ${rarityFilter === rk ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setRarityFilter(rk)}
                      >
                        {rk === 'all' ? 'Tất cả (15)' : RARITY_META[rk].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: '12px' }}>
                  {filteredDex.map((spec) => {
                    const rm = RARITY_META[spec.rarity];
                    return (
                      <div
                        key={spec.code}
                        style={{
                          padding: '12px',
                          borderRadius: '12px',
                          border: `1px solid ${spec.owned ? rm.border : '#e2e8f0'}`,
                          background: spec.owned ? rm.bg : '#f8fafc',
                          opacity: spec.owned ? 1 : 0.72,
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'center', filter: spec.owned ? 'none' : 'grayscale(85%) opacity(0.65)' }}>
                          <PetArtwork
                            species={spec.code}
                            variant={spec.variants[0]}
                            rarity={spec.rarity}
                            stage={spec.owned ? 2 : 1}
                            status="happy"
                            isHatched={true}
                            size={88}
                            animate={false}
                          />
                        </div>
                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>{spec.name}</div>
                        <div style={{ fontSize: '0.73rem', color: rm.color, fontWeight: 700, marginBottom: '4px' }}>
                          {rm.label} • {spec.elementLabel}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b', lineHeight: 1.35, minHeight: '32px' }}>
                          {spec.tagline}
                        </div>
                        <div style={{ marginTop: '6px', fontSize: '0.74rem', fontWeight: 700, color: spec.owned ? '#059669' : '#94a3b8' }}>
                          {spec.owned ? '✅ Đã mở khóa' : '🔒 Chưa sở hữu'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: CÂY CỔ THỤ & ĐUA TOP THÁNG ==================== */}
          {activeTab === 'leaderboard' && leaderboard && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Cây Cổ Thụ Phòng Ban Của Bạn */}
              {garden?.departmentSeason && (
                <div
                  className="panel"
                  style={{
                    background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 60%, #fffbeb 100%)',
                    border: '1px solid #a7f3d0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <DepartmentTreeArtwork treeLevel={garden.departmentSeason.treeLevel} size={115} />
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#059669', textTransform: 'uppercase' }}>
                        Cây Cổ Thụ Phòng Ban Của Bạn • Tháng {month}
                      </div>
                      <h3 style={{ margin: '2px 0 4px', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                        {garden.departmentSeason.departmentName}
                      </h3>
                      <div style={{ fontSize: '0.88rem', color: '#334155', fontWeight: 600 }}>
                        🌳 Cấp {garden.departmentSeason.treeLevel}/5: <strong>{garden.departmentSeason.treeName}</strong>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                        Quân số: <strong>{garden.departmentSeason.memberCount} người</strong> • Tỷ lệ đúng giờ:{' '}
                        <strong style={{ color: '#059669' }}>{garden.departmentSeason.onTimeRatePct}%</strong> • Ngày Vàng (100% đúng giờ):{' '}
                        <strong style={{ color: '#d97706' }}>{garden.departmentSeason.perfectDaysCount} ngày</strong>
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        display: 'inline-block',
                        padding: '6px 14px',
                        borderRadius: '20px',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                        background: LEAGUE_META[garden.departmentSeason.leagueTier]?.bg || '#f1f5f9',
                        color: LEAGUE_META[garden.departmentSeason.leagueTier]?.color || '#334155',
                      }}
                    >
                      <Crown size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                      Hạng {LEAGUE_META[garden.departmentSeason.leagueTier]?.label || 'Đồng'}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '6px' }}>
                      Điểm thi đua: <strong>{garden.departmentSeason.score}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Bảng Xếp Hạng Phòng Ban / Xưởng */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Trees size={18} color="#059669" /> Giải Đấu Liên Phòng Ban / Xưởng — Tháng {month}
                </div>
                <div className="table-responsive-box">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th style={{ width: '60px' }}>Hạng</th>
                        <th>Phòng Ban / Xưởng</th>
                        <th>Cây Cổ Thụ</th>
                        <th style={{ textAlign: 'center' }}>Quân số</th>
                        <th style={{ textAlign: 'center' }}>Đúng giờ (%)</th>
                        <th style={{ textAlign: 'center' }}>Ngày Vàng</th>
                        <th style={{ textAlign: 'center' }}>Bậc Hạng</th>
                        <th style={{ textAlign: 'right' }}>Điểm TB</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(leaderboard.departments || []).map((d) => {
                        const lm = LEAGUE_META[d.leagueTier] || LEAGUE_META.bronze;
                        const isMine = d.departmentName === garden?.employee?.departmentName;
                        return (
                          <tr key={d.departmentName} style={{ background: isMine ? '#f0fdf4' : undefined }}>
                            <td>
                              <strong style={{ fontSize: '1rem' }}>
                                {d.rank === 1 ? '🥇' : d.rank === 2 ? '🥈' : d.rank === 3 ? '🥉' : `#${d.rank}`}
                              </strong>
                            </td>
                            <td>
                              <strong>{d.departmentName}</strong>
                              {isMine && <span className="badge" style={{ marginLeft: 6, background: '#d1fae5', color: '#047857', fontSize: '0.7rem' }}>Phòng bạn</span>}
                            </td>
                            <td>
                              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#047857' }}>
                                Lv.{d.treeLevel} • {d.treeName}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>{d.memberCount}</td>
                            <td style={{ textAlign: 'center', fontWeight: 700, color: d.onTimeRatePct >= 85 ? '#059669' : '#d97706' }}>
                              {d.onTimeRatePct}%
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 700, color: '#b45309' }}>{d.perfectDaysCount}</td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{ padding: '2px 10px', borderRadius: '14px', fontSize: '0.76rem', fontWeight: 700, background: lm.bg, color: lm.color }}>
                                {lm.label}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 800 }}>{d.score}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Top Cá Nhân Chuyên Cần Tháng */}
              <div className="panel">
                <div className="panel-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Award size={18} color="#d97706" /> Top Cá Nhân Chuyên Cần Tháng {month}
                  </span>
                  <select
                    className="form-control"
                    style={{ width: '220px', padding: '5px 10px', fontSize: '0.82rem' }}
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                  >
                    <option value="">Tất cả Phòng ban / Xưởng</option>
                    {(leaderboard.departments || []).map((d) => (
                      <option key={d.departmentName} value={d.departmentName}>
                        {d.departmentName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="table-responsive-box">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th style={{ width: '55px' }}>Top</th>
                        <th>Nhân viên</th>
                        <th>Linh Thú đồng hành</th>
                        <th style={{ textAlign: 'center' }}>Đúng giờ</th>
                        <th style={{ textAlign: 'center' }}>Đến sớm</th>
                        <th style={{ textAlign: 'right' }}>Xu tháng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredIndividuals.map((ind) => (
                        <tr key={ind.machineUserId} style={{ background: ind.machineUserId === Number(machineUserId) ? '#fffbeb' : undefined }}>
                          <td>
                            <strong>{ind.rank <= 3 ? ['🥇', '🥈', '🥉'][ind.rank - 1] : `#${ind.rank}`}</strong>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{ind.employeeName}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {ind.employeeCode} • {ind.departmentName}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <PetArtwork
                                species={ind.pet.species}
                                variant={ind.pet.variant}
                                rarity={ind.pet.rarity}
                                stage={ind.pet.stage}
                                status={ind.pet.status}
                                isHatched={ind.pet.isHatched}
                                size={42}
                                animate={false}
                              />
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{ind.pet.petName}</div>
                                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                  {ind.pet.speciesName} • {ind.pet.isHatched ? `Lv.${ind.pet.level}` : 'Trứng'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 700, color: '#059669' }}>{ind.onTimeDays} ngày</td>
                          <td style={{ textAlign: 'center', fontWeight: 600, color: '#2563eb' }}>{ind.earlyDays}</td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#b45309' }}>+{ind.monthlyCoinsEarned} Xu</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: NHẬT KÝ ĐIỂM THÁNG ==================== */}
          {activeTab === 'history' && garden && (
            <div className="panel">
              <div className="panel-title">📜 Nhật Ký Thưởng / Phạt Chuyên Cần Tháng {month}</div>
              {(garden.recentEvents || []).length === 0 ? (
                <div className="panel-empty">Chưa có dữ liệu chấm công nào trong tháng {month}.</div>
              ) : (
                <div className="table-responsive-box">
                  <table className="mini-table">
                    <thead>
                      <tr>
                        <th>Ngày</th>
                        <th>Nguồn</th>
                        <th>Trạng thái</th>
                        <th>Vào / Ra</th>
                        <th style={{ textAlign: 'center' }}>EXP</th>
                        <th style={{ textAlign: 'center' }}>Độ No</th>
                        <th style={{ textAlign: 'right' }}>Xu nhận</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {garden.recentEvents.map((ev) => {
                        const rm = RESULT_META[ev.resultType] || RESULT_META.on_time;
                        const totalCoins = Number(ev.coinsDelta || 0) + Number(ev.earlyChestCoins || 0);
                        return (
                          <tr key={ev.id}>
                            <td><strong>{ev.workDate}</strong></td>
                            <td style={{ fontSize: '0.8rem' }}>
                              {ev.source === 'MOBILE_GPS'
                                ? '📱 App GPS'
                                : ev.source === 'LEAVE_SHIELD'
                                  ? '🛡️ Khiên Nghỉ'
                                  : '🖐️ Máy RJ'}
                            </td>
                            <td>
                              <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '0.76rem', fontWeight: 700, background: rm.bg, color: rm.color }}>
                                {rm.label}
                              </span>
                            </td>
                            <td style={{ fontSize: '0.82rem' }}>
                              {ev.checkInTime || '--'} / {ev.checkOutTime || '--'}
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 700, color: ev.expDelta > 0 ? '#2563eb' : '#94a3b8' }}>
                              {ev.expDelta > 0 ? `+${ev.expDelta}` : '0'}
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 700, color: ev.hungerDelta >= 0 ? '#059669' : '#dc2626' }}>
                              {ev.hungerDelta > 0 ? `+${ev.hungerDelta}` : ev.hungerDelta}
                            </td>
                            <td style={{ textAlign: 'right', fontWeight: 800, color: '#b45309' }}>
                              {totalCoins > 0 ? `+${totalCoins} Xu` : '--'}
                            </td>
                            <td style={{ fontSize: '0.8rem', color: '#475569' }}>
                              {ev.note}
                              {ev.earlyChestOpened ? ` • Rương sáng +${ev.earlyChestCoins} Xu` : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modal Đổi tên & Màu lông */}
      {customizeOpen && pet && (
        <div className="modal-backdrop" onClick={() => setCustomizeOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '420px', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Tùy Chỉnh Linh Thú</h3>
              <button type="button" className="icon-btn" onClick={() => setCustomizeOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveCustomize}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
                <PetArtwork
                  species={pet.species}
                  variant={pet.availableVariants?.find((v) => v.code === editVariant) || pet.variant}
                  rarity={pet.rarity}
                  stage={pet.stage}
                  status={pet.status}
                  isHatched={pet.isHatched}
                  size={120}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Đặt tên riêng cho linh thú</label>
                <input
                  type="text"
                  className="form-control"
                  maxLength={40}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="form-label">Chọn biến thể màu sắc (miễn phí)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  {(pet.availableVariants || []).map((v) => (
                    <button
                      key={v.code}
                      type="button"
                      onClick={() => setEditVariant(v.code)}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '10px',
                        border: editVariant === v.code ? '2px solid #059669' : '1px solid #e2e8f0',
                        background: editVariant === v.code ? '#ecfdf5' : '#ffffff',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          background: v.primary,
                          border: '1px solid #cbd5e1',
                          verticalAlign: 'middle',
                          marginRight: 5,
                        }}
                      />
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                Lưu Diện Mạo
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal chúc mừng nở trứng mới */}
      {hatchedCelebration && (
        <div className="modal-backdrop" onClick={() => setHatchedCelebration(null)}>
          <div className="modal-card" style={{ maxWidth: '400px', padding: '24px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#d97706', textTransform: 'uppercase' }}>
              🎉 Trứng Đã Nở Thành Công!
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
              <PetArtwork
                species={hatchedCelebration.species}
                variant={hatchedCelebration.variant}
                rarity={hatchedCelebration.rarity}
                stage={1}
                status="happy"
                isHatched={true}
                size={150}
              />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem', fontWeight: 800 }}>{hatchedCelebration.speciesName}</h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.86rem', color: '#475569' }}>
              Biến thể <strong>{hatchedCelebration.variant?.label}</strong> • Hệ {hatchedCelebration.elementLabel}
            </p>
            <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setHatchedCelebration(null)}>
              Tuyệt vời!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
