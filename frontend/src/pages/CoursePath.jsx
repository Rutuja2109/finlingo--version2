import React, { useEffect, useState } from "react";
import { courseSubtitle } from "@/lib/course";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Lock, Check, ChevronLeft, Skull, Star, Zap, Crown, Flag, MapPin } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { trackChapterStarted } from "@/lib/firebase";
import Lumi from "@/components/Lumi";
import { useTranslation } from "react-i18next";

export default function CoursePath() {
  const { t } = useTranslation();
  const { courseId } = useParams();
  const nav = useNavigate();
  const [course, setCourse] = useState(null);
  const { isPro } = useAuth();

  useEffect(() => {
    api.get(`/courses/${courseId}/full`).then(({ data }) => setCourse(data));
  }, [courseId]);

  if (!course) return (
    <div className="flex flex-col items-center justify-center py-20 gap-3">
      <Lumi size={80} mood="happy" className="lumi-float" />
      <p className="text-zinc-500 font-semibold">{t("coursePath.loading_your_path")}</p>
    </div>
  );

  // Flatten all nodes across chapters for the winding path
  const allNodes = [];
  course.chapters.forEach((ch, ci) => {
    // Chapter banner node
    allNodes.push({ type: "chapter_banner", ch, ci });
    const allConcepts = ch.modules.flatMap((m) => m.concepts);
    allConcepts.forEach((concept, idx) => {
      allNodes.push({ type: "concept", concept, ch, ci, idx });
    });
    // Boss battle node
    const doneCount = allConcepts.filter((c) => ["completed", "mastered"].includes(c.progress?.status)).length;
    const bossReady = doneCount === allConcepts.length && allConcepts.length > 0;
    allNodes.push({ type: "boss", ch, ci, bossReady, bossDone: bossReady, total: allConcepts.length, done: doneCount });
  });

  return (
    <div className="pb-32 max-w-lg mx-auto">
      {/* Header */}
      <button onClick={() => nav("/courses")}
        className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 mb-5">
        <ChevronLeft className="w-4 h-4" /> {t("coursePath.all_courses")} </button>

      <div className="rounded-3xl p-6 mb-8 text-white relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${course.color}dd, #1B1B1F)` }}>
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
        <div className="relative">
          <p className="uppercase tracking-[0.25em] text-xs font-bold text-white/70">{course.certification}</p>
          <h1 className="font-[Outfit] font-black text-3xl tracking-tight">{course.name}</h1>
          <p className="text-white/80 text-sm mt-1">{courseSubtitle(course)}</p>
        </div>
      </div>

      {!isPro && (
        <button onClick={() => nav("/pro")} data-testid="free-preview-banner"
          className="w-full flex items-center gap-3 text-left rounded-2xl bg-amber-50 border-2 border-amber-300 p-3.5 mb-6">
          <span className="w-10 h-10 rounded-xl bg-amber-400 text-white grid place-items-center shrink-0"><Crown className="w-5 h-5" /></span>
          <span className="flex-1">
            <span className="block font-[Outfit] font-extrabold text-[15px]">{t("coursePath.free_preview_lessons", { n: course.free_concepts || 2 })}</span>
            <span className="block text-[13px] text-zinc-600">{t("coursePath.one_pro_plan_49_a_month")}</span>
          </span>
        </button>
      )}

      {/* Journey road: one road down the middle, lessons are the stops on it.
          Each row paints its own stretch of road, so the part already travelled shows in the course colour. */}
      <div className="relative px-2">
        <div className="relative flex justify-center pb-1">
          <span className="relative z-10 inline-flex items-center gap-1 rounded-full bg-zinc-900 text-white text-[11px] font-black tracking-[0.18em] uppercase px-3 py-1.5 shadow">
            <MapPin className="w-3.5 h-3.5" />{t("coursePath.start")}
          </span>
        </div>
        {allNodes.map((node, ni) => {
          if (node.type === "chapter_banner") {
            return (
              <RoadRow key={`ch-${node.ci}`} travelled={["completed", "mastered"].includes(allNodes[ni + 1]?.concept?.progress?.status)} color={course.color} className="py-5">
                <ChapterBanner ch={node.ch} ci={node.ci} color={course.color} />
              </RoadRow>
            );
          }
          if (node.type === "boss") {
            return (
              <RoadRow key={`boss-${node.ci}`} travelled={node.bossReady} color={course.color} className="py-5">
                <BossNode ch={node.ch} bossReady={node.bossReady}
                  done={node.done} total={node.total} onPress={() => nav(`/boss/${node.ch.id}`)} />
              </RoadRow>
            );
          }
          // Labels alternate sides of the road so the journey reads left, right, left...
          const side = node.idx % 2 === 0 ? "left" : "right";
          const st = node.concept.progress?.status;
          const handleConceptClick = () => {
            if (node.idx === 0) {
              trackChapterStarted({ chapterId: node.ch.id, chapterTitle: node.ch.title, chapterOrder: node.ci + 1 });
            }
            nav(node.concept.locked ? "/pro" : `/concept/${node.concept.id}`);
          };
          return (
            <RoadRow key={node.concept.id} travelled={st === "completed" || st === "mastered"} color={course.color} className="py-4">
              <ConceptNode concept={node.concept} color={course.color}
                side={side} index={node.idx + 1}
                onClick={handleConceptClick} />
            </RoadRow>
          );
        })}
        <div className="relative flex justify-center pt-1">
          <span className="relative z-10 w-12 h-12 rounded-full bg-white border-2 border-zinc-200 grid place-items-center shadow">
            <Flag className="w-5 h-5 text-[#FF6B35]" fill="currentColor" />
          </span>
        </div>
      </div>
    </div>
  );
}

// One stretch of the road: grey asphalt ahead, course colour where the learner has already been, white dashes down the middle.
function RoadRow({ travelled, color, className = "", children }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-12 z-0" aria-hidden="true"
        style={{ background: travelled ? color : "#E4E4E7" }}>
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px]"
          style={{ backgroundImage: "repeating-linear-gradient(to bottom, rgba(255,255,255,0.95) 0 12px, transparent 12px 24px)" }} />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function ChapterBanner({ ch, ci, color }) {
  const { t } = useTranslation();
  return (
    <div className="relative z-10 flex justify-center">
      <div className="px-5 py-3 rounded-2xl text-center shadow-lg border-2 bg-white"
        style={{ borderColor: `${color}55` }}>
        <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-zinc-500">{t("coursePath.chapter_v1", { v1: ci + 1 })}</p>
        <p className="font-[Outfit] font-black text-base tracking-tight text-zinc-900">{ch.title}</p>
      </div>
    </div>
  );
}

function ConceptNode({ concept, color, side, index, onClick }) {
  const { t } = useTranslation();
  const status = concept.progress?.status || "locked";
  const isLocked = status === "locked";
  const isDone = status === "completed" || status === "mastered";
  const isMastered = status === "mastered";
  const proLocked = !!concept.locked;
  const isAvailable = !isLocked && !isDone && !proLocked;

  const label = (
    <div className={side === "left" ? "text-right" : "text-left"}>
      <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-bold">{t("coursePath.concept_index", { index })}</p>
      <p className={`font-[Outfit] font-bold text-[15px] tracking-tight leading-tight ${isLocked && !proLocked ? "text-zinc-500" : "text-zinc-900"}`}>{concept.title}</p>
      {proLocked && <p className="text-xs font-bold text-amber-600 mt-0.5">{t("coursePath.pro_lesson")}</p>}
      {!isLocked && !proLocked && (
        <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{concept.learning_objective}</p>
      )}
    </div>
  );

  return (
    <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      {side === "left" ? label : <span />}
      {/* Node bubble */}
      <button
        data-testid={`concept-node-${concept.id}`}
        disabled={isLocked && !proLocked}
        onClick={onClick}
        className={`relative w-[72px] h-[72px] rounded-[22px] grid place-items-center shadow-xl ring-4 ring-white transition-all duration-300 shrink-0
          ${!isLocked || proLocked ? "active:scale-95 hover:scale-105 hover:-translate-y-1" : "cursor-not-allowed"}
        `}
        style={{
          background: proLocked
            ? "linear-gradient(135deg, #FBBF24, #F59E0B)"
            : isLocked
            ? "#E4E4E7"
            : isDone
            ? "linear-gradient(135deg, #10B981, #059669)"
            : `linear-gradient(135deg, ${color}, ${color}bb)`,
          boxShadow: isLocked
            ? "0 6px 14px -6px rgba(0,0,0,0.15)"
            : isDone
            ? "0 14px 28px -10px #10B98160"
            : `0 14px 28px -10px ${color}70`,
        }}
      >
        {proLocked && <Crown className="w-7 h-7 text-white" />}
        {isLocked && !proLocked && <Lock className="w-6 h-6 text-zinc-500" />}
        {isDone && <Check className="w-8 h-8 text-white" strokeWidth={3} />}
        {isAvailable && <Lumi size={48} mood="happy" />}

        {proLocked && (
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-zinc-900 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">{t("coursePath.pro")}</span>
        )}

        {isMastered && (
          <span className="absolute -top-2 -right-2 w-5 h-5 bg-[#FBBF24] rounded-full grid place-items-center">
            <Star className="w-3 h-3 text-zinc-900" fill="currentColor" />
          </span>
        )}

        {isAvailable && (
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#FF6B35] text-white text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap">
            {t("coursePath.plus_xp", { xp: concept.xp_reward })}
          </span>
        )}
      </button>

      {side === "right" ? label : <span />}
    </div>
  );
}

function BossNode({ ch, bossReady, done, total, onPress }) {
  const { t } = useTranslation();
  return (
    <div className="relative z-10 flex justify-center">
      <button
        data-testid={`boss-cta-${ch.id}`}
        disabled={!bossReady}
        onClick={onPress}
        className={`w-full max-w-xs rounded-3xl p-5 flex items-center gap-4 transition-all duration-200 shadow-xl
          ${bossReady
            ? "bg-gradient-to-br from-zinc-950 via-zinc-900 to-[#1a0a2e] text-white hover:scale-[1.02] hover:shadow-2xl active:scale-[0.98]"
            : "bg-white border-2 border-zinc-200 text-zinc-500 cursor-not-allowed"}`}
      >
        <div className={`w-14 h-14 rounded-2xl grid place-items-center shrink-0
          ${bossReady ? "bg-[#EC4899]/25 text-[#EC4899]" : "bg-zinc-200 text-zinc-500"}`}>
          {bossReady ? <Skull className="w-7 h-7" /> : <Lock className="w-6 h-6" />}
        </div>
        <div className="text-left">
          <p className={`text-[9px] uppercase tracking-[0.35em] font-bold ${bossReady ? "text-[#EC4899]" : "text-zinc-500"}`}>{t("coursePath.boss_battle")}</p>
          <p className="font-[Outfit] font-black text-base leading-tight">
            {bossReady ? t("coursePath.challenge_the_boss") : t("coursePath.complete_all_concepts_first")}
          </p>
          <p className={`text-xs mt-0.5 ${bossReady ? "text-white/60" : "text-zinc-500"}`}>
            {bossReady
              ? t("coursePath.20_mixed_questions_200_xp")
              : `${done} / ${total} concepts done`}
          </p>
        </div>
        {bossReady && <Zap className="w-5 h-5 text-[#FBBF24] ml-auto" />}
      </button>
    </div>
  );
}
