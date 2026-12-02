import React from 'react';
import {
  Flame,
  Calendar,
  ArrowRight,
  Trophy,
  Users,
  Shield,
  Zap,
  MapPin,
  GraduationCap,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NEWS_DATA } from '../data/clubData';
import { getPlayerFullName, getPlayerFlag, getPlayerStats } from '../utils/playerHelpers';

export const HomeDashboard: React.FC = () => {
  const {
    setActiveTab,
    setSelectedMatchId,
    setSelectedPlayerId,
    setSelectedNewsId,
    players,
    matches,
    clubInfo,
    standings,
  } = useApp();

  const ongamMatch = matches.find(m => m.id === 'm-ongam-1') || matches[0];
  const nextBigMatch = matches.find(m => m.status === 'upcoming') || matches[1] || matches[0];
  const starPlayer = players.find(p => p.isCaptain) || players[0] || null;
  const otherTalents = players.filter(p => p.id !== starPlayer?.id).slice(0, 3);
  const topStandings = (standings || []).slice(0, 5);
  const ourClubRow =
    standings?.find(s => s.isOurClub || s.teamName.toLowerCase().includes('diallor')) || standings?.[0];

  return (
    <div className="space-y-8 animate-in fade-in">
      {/* 1. HERO ÉPURÉ */}
      <section className="relative rounded-3xl overflow-hidden bg-slate-950 border border-slate-800 shadow-xl p-6 sm:p-8 lg:p-10 text-white min-h-[340px] flex items-center">
        <div className="absolute inset-0 z-0 overflow-hidden">
          <img
            src={clubInfo.backgroundUrls?.homeHero || clubInfo.bannerBackgroundUrl || '/diallore-team-banner.jpg'}
            alt={`Effectif officiel de ${clubInfo.name}`}
            className="w-full h-full object-cover object-[center_35%]"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/35 pointer-events-none" />
        </div>

        <div className="relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/35 text-red-100 border border-red-500/50 text-[11px] font-black tracking-wider uppercase backdrop-blur-md">
              <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
              <span>Institut de Formation & de Football • Touba-Mbacké</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              Faire du football un{' '}
              <span className="bg-gradient-to-r from-amber-400 via-yellow-300 to-red-400 bg-clip-text text-transparent">
                moteur d'éducation
              </span>{' '}
              et d'excellence
            </h1>

            <p className="text-xs sm:text-sm text-slate-200 max-w-xl leading-relaxed">
              L'<strong>{clubInfo.name}</strong> forme la relève à Touba-Mbacké : rigueur sportive, suivi scolaire et ambitions nationales.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className="px-5 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-xs font-black transition flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Effectif ({players.length} joueurs)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className="px-5 py-3 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 text-xs font-bold border border-slate-700 transition flex items-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-amber-400" />
                <span>Matchs & Calendrier</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-2xl bg-slate-950/85 border border-slate-700/80 p-5 backdrop-blur-md space-y-3">
              <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-red-500/40 flex items-center justify-center p-1.5 flex-shrink-0">
                  <img src={clubInfo.logoUrl || '/icon.svg'} alt={clubInfo.name} className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-white truncate">{clubInfo.name}</h2>
                  <p className="text-[11px] text-amber-400 font-semibold">
                    Coach {clubInfo.coach} • {ourClubRow ? `${ourClubRow.position === 1 ? '1er' : `${ourClubRow.position}e`} ONGAM` : 'Touba-Mbacké'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Dernier match</span>
                  <span className="font-black text-emerald-400">3 - 0 (Forfait)</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Classement</span>
                  <span className="font-black text-amber-400">
                    {ourClubRow ? `${ourClubRow.position === 1 ? '1er' : `${ourClubRow.position}e`} • ${ourClubRow.points} pts` : '1er • 3 pts'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MATCHS & CLASSEMENT (2 COLONNES COMPACTES) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Gauche : Dernier résultat & Prochain match */}
        <div className="lg:col-span-6 rounded-3xl bg-slate-950 border border-slate-800 p-6 text-white flex flex-col justify-between space-y-5 shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
                <Trophy className="w-3 h-3 text-amber-400" />
                Victoire 3 - 0 (Forfait ONGAM)
              </span>
              {ongamMatch && (
                <button
                  type="button"
                  onClick={() => setSelectedMatchId(ongamMatch.id)}
                  className="text-xs font-bold text-amber-400 hover:underline cursor-pointer"
                >
                  Feuille de match →
                </button>
              )}
            </div>

            {nextBigMatch && (
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-bold text-amber-400 uppercase">Prochain Rendez-vous</span>
                  <span>{nextBigMatch.date} • {nextBigMatch.time}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={clubInfo.logoUrl || '/icon.svg'} alt={clubInfo.name} className="w-9 h-9 rounded-lg bg-white p-1 object-contain flex-shrink-0" />
                    <span className="text-xs sm:text-sm font-black truncate">{nextBigMatch.homeTeamName}</span>
                  </div>
                  <span className="text-sm font-black text-amber-500 font-mono flex-shrink-0">VS</span>
                  <div className="flex items-center gap-2 min-w-0 justify-end">
                    <span className="text-xs sm:text-sm font-black truncate text-right">{nextBigMatch.awayTeamName}</span>
                    {nextBigMatch.opponentLogo?.startsWith('/') || nextBigMatch.opponentLogo?.startsWith('http') ? (
                      <img src={nextBigMatch.opponentLogo} alt={nextBigMatch.opponent} className="w-9 h-9 rounded-lg bg-white p-1 object-contain flex-shrink-0" />
                    ) : (
                      <span className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">
                        {nextBigMatch.opponentLogo}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  <span className="truncate">{nextBigMatch.venue}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {nextBigMatch && (
              <button
                type="button"
                onClick={() => setSelectedMatchId(nextBigMatch.id)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Détails du match</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition cursor-pointer"
            >
              Calendrier complet
            </button>
          </div>
        </div>

        {/* Droite : Mini-Classement ONGAM */}
        <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">
                ONGAM Cadets 2026
              </span>
              <h2 className="text-lg font-black text-slate-900">Classement du Groupe</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Résultats <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 font-bold uppercase text-[10px] border-b border-slate-100">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 px-2">Club</th>
                  <th className="py-2 px-2 text-center">J</th>
                  <th className="py-2 px-2 text-center">DIFF</th>
                  <th className="py-2 pl-2 text-right">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topStandings.length > 0 ? (
                  topStandings.map((row) => {
                    const isOurs = Boolean(row.isOurClub || row.teamName.toLowerCase().includes('diallor'));
                    return (
                      <tr key={row.id} className={isOurs ? 'bg-amber-50/90 font-bold' : ''}>
                        <td className="py-2.5 pr-2">
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-black ${
                              row.position === 1
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.position}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {row.logoUrl ? (
                              <img src={row.logoUrl} alt={row.teamName} className="w-5 h-5 object-contain flex-shrink-0" />
                            ) : (
                              <Shield className="w-4 h-4 text-slate-400 flex-shrink-0" />
                            )}
                            <span className={`truncate ${isOurs ? 'text-amber-700 font-black' : 'text-slate-800'}`}>
                              {row.teamName}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono text-slate-600">{row.played}</td>
                        <td className="py-2.5 px-2 text-center font-mono">
                          <span className={row.goalDifference > 0 ? 'text-emerald-600' : row.goalDifference < 0 ? 'text-red-500' : 'text-slate-400'}>
                            {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono font-black text-slate-900">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      Aucun classement disponible.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. JOUEURS CLÉS (CAPITAINE & PÉPITES) */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
              Effectif & Schémas Tactiques
            </span>
            <h2 className="text-lg font-black text-slate-900">Joueurs Clés de l'Académie</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Tout l'effectif ({players.length}) <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {starPlayer && (
            <div className="lg:col-span-6 p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-amber-500 bg-slate-800 flex-shrink-0">
                <img
                  src={starPlayer.photoUrl}
                  alt={starPlayer.name}
                  className="w-full h-full object-cover object-top"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
              <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                <div className="flex items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-base">{getPlayerFlag(starPlayer)}</span>
                  <h3 className="text-base font-black text-slate-900 truncate">
                    {getPlayerFullName(starPlayer)}
                  </h3>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black font-mono">
                    #{starPlayer.number}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Capitaine • {getPlayerStats(starPlayer).goals} buts • {getPlayerStats(starPlayer).assists} passes
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedPlayerId(starPlayer.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Voir la fiche</span>
                </button>
              </div>
            </div>
          )}

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {otherTalents.map((player) => (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedPlayerId(player.id)}
                className="flex sm:flex-col items-center sm:items-start justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-500/60 transition text-left cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0 w-full">
                  <img
                    src={player.photoUrl}
                    alt={player.name}
                    className="w-10 h-10 rounded-xl object-cover object-top bg-slate-800 flex-shrink-0"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-slate-900 truncate group-hover:text-emerald-600">
                      {getPlayerFullName(player)}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      #{player.number} • {player.positionDetail || player.position}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 sm:hidden flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. ACTUALITÉS & DÉTECTIONS */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-500" />
            <div>
              <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest block">
                Actualités & Détections
              </span>
              <h2 className="text-lg font-black text-slate-900">La Vie de l'Institut</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('news')}
            className="text-xs font-bold text-amber-600 hover:underline flex items-center gap-1 cursor-pointer"
          >
            Toutes les actualités <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {NEWS_DATA.slice(0, 3).map(article => (
            <div
              key={article.id}
              onClick={() => setSelectedNewsId(article.id)}
              className="rounded-2xl border border-slate-100 hover:border-emerald-500/50 bg-slate-50/70 overflow-hidden cursor-pointer transition group flex flex-col justify-between"
            >
              <div className="h-36 overflow-hidden bg-slate-800">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
              </div>

              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold text-amber-600 uppercase">
                    <span>{article.category}</span>
                    <span className="text-slate-400">• {article.publishedAt}</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-600 transition mt-1 line-clamp-2">
                    {article.title}
                  </h3>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNewsId(article.id);
                    }}
                    className="inline-flex items-center text-xs font-bold text-emerald-600 hover:text-emerald-700 gap-1 group-hover:translate-x-1 transition cursor-pointer"
                  >
                    <span>Lire l'article</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
