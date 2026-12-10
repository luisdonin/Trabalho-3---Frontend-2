export const StatusModal = ({ phase, endSnapshot, onResume, onRestart, onTitle }) => {
  if (phase !== 'paused' && phase !== 'gameover') {
    return null;
  }

  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1115]/60 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          className="w-full max-w-sm bg-[#f4f1ea] text-[#1d2127] border-2 border-[#262b33] shadow-[8px_8px_0px_rgba(16,18,22,0.9)] p-6"
        >
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#15803d]">
            Pausa arquitetônica
          </div>
          <h2 id="pause-modal-title" className="mt-1 text-2xl font-black tracking-tight">
            Partida pausada
          </h2>
          <p className="mt-1 text-sm text-[#4b5563]">
            Respire antes de voltar a limpar as pilhas de papel.
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full px-4 py-3 bg-[#15803d] hover:bg-[#166534] text-white font-bold border-2 border-[#1d2127] cursor-pointer"
            >
              Continuar →
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-full px-4 py-2.5 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] font-semibold border-2 border-[#262b33] cursor-pointer"
            >
              Reiniciar partida
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="w-full px-4 py-2.5 bg-transparent hover:bg-[#e7e2d7] text-[#1d2127] font-semibold border border-[#9ca3af] cursor-pointer"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!endSnapshot) return null;
  const isVictory = endSnapshot.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f1115]/68 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-modal-title"
        className="w-full max-w-md bg-[#f4f1ea] text-[#1d2127] border-2 border-[#262b33] shadow-[8px_8px_0px_rgba(16,18,22,0.9)] p-6 sm:p-7"
      >
        <div
          className={`text-xs font-bold uppercase tracking-[0.16em] ${
            isVictory ? 'text-[#15803d]' : 'text-[#b91c1c]'
          }`}
        >
          {isVictory ? 'Todas as alas concluídas' : 'Sobrecarga de tarefas'}
        </div>
        <h2 id="end-modal-title" className="mt-1 text-3xl font-black tracking-tight">
          {isVictory ? 'Escritório concluído!' : 'Interrompido!'}
        </h2>
        <p className="mt-1 text-sm text-[#4b5563]">
          {isVictory
            ? 'Você eliminou todas as caixas verdes de papel e chegou à escada da cobertura.'
            : 'Interrupções demais dos colegas atrapalharam seu caminho pelo escritório.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Pontuação / Recorde
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {Math.round(endSnapshot.score)}
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Recorde {Math.round(endSnapshot.bestScore)}
            </div>
          </div>

          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Caixas limpas
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {endSnapshot.boxesCleared}/{endSnapshot.boxesTotal}
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Alas {endSnapshot.floorsCleared}/{endSnapshot.totalFloors}
            </div>
          </div>

          <div className="bg-[#e7e2d7] border border-[#9ca3af] p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#4b5563]">
              Tempo
            </div>
            <div className="mt-0.5 text-lg font-extrabold tabular-nums">
              {Math.round(endSnapshot.elapsedSec)}s
            </div>
            <div className="text-[11px] font-semibold tabular-nums text-[#6b7280]">
              Interrupções {endSnapshot.interruptionsTaken}
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="flex-1 px-4 py-3 bg-[#15803d] hover:bg-[#166534] text-white font-bold border-2 border-[#1d2127] cursor-pointer"
          >
            {isVictory ? 'Jogar novamente →' : 'Tentar novamente →'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="px-4 py-3 bg-[#e7e2d7] hover:bg-[#dad3c4] text-[#1d2127] font-semibold border-2 border-[#262b33] cursor-pointer"
          >
            Início
          </button>
        </div>
      </div>
    </div>
  );
};
