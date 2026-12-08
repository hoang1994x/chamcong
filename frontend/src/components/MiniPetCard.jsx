import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Coins, Flame, Gift, Heart } from 'lucide-react';
import { apiGet, thisMonthStr } from '../api';
import { PetArtwork } from './PetArtwork';

export default function MiniPetCard({ machineUserId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!machineUserId) return;
    let alive = true;
    apiGet(`/api/v1/gamification/me?machineUserId=${machineUserId}&month=${thisMonthStr()}`)
      .then((res) => alive && setData(res))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [machineUserId]);

  if (!machineUserId || !data?.activePet) return null;

  const pet = data.activePet;
  const profile = data.profile;
  const mp = data.monthlyProgress;
  const chests = data.unopenedChests?.length || 0;

  return (
    <div
      className="panel"
      style={{
        marginBottom: '16px',
        padding: '14px 18px',
        background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 55%, #fffbeb 100%)',
        border: '1px solid #a7f3d0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <PetArtwork
          species={pet.species}
          variant={pet.variant}
          rarity={pet.rarity}
          stage={pet.stage}
          status={pet.status}
          isHatched={pet.isHatched}
          size={68}
        />
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '1rem', color: '#0f172a' }}>
              {pet.isHatched ? `${pet.customName} (Lv.${pet.level})` : '🥚 Quả Trứng Dược Thảo (Đang ấp)'}
            </strong>
            {chests > 0 && (
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '14px',
                  background: '#fef3c7',
                  color: '#b45309',
                  border: '1px solid #f59e0b',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Gift size={12} /> {chests} Rương Sáng Sớm!
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '5px', fontSize: '0.82rem', color: '#475569' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Coins size={14} color="#d97706" /> <strong style={{ color: '#b45309' }}>{profile.coins} Xu</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Heart size={14} color="#ef4444" /> Độ No: <strong>{pet.hunger}/100</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Flame size={14} color="#059669" /> Đúng giờ tháng: <strong>{mp?.onTimeDays || 0}/{mp?.workingDaysCount || 22}</strong>
            </span>
          </div>
        </div>
      </div>

      <Link
        to="/vuon-thu"
        className="btn btn-primary btn-sm"
        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
      >
        Vào Vườn Thú <ArrowRight size={14} />
      </Link>
    </div>
  );
}
