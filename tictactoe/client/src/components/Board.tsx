import React, { useMemo } from 'react';
import { CellState, Symbol, SubBoardResult } from '../types';

interface BoardProps {
  boards: CellState[][];
  subResults: (SubBoardResult | null)[];
  activeBoard: number | null;
  currentTurn: Symbol;
  winner: Symbol | "draw" | null;
  lastMove: { boardIdx: number, cellIdx: number } | null;
  onCellClick: (boardIdx: number, cellIdx: number) => void;
  mySymbol: Symbol | null;
  disabled: boolean;
}

const PLAYER_META = {
  X: { color: "var(--nasty-color)", glow: "rgba(232,160,191,0.2)" },
  O: { color: "var(--mild-color)", glow: "rgba(255,215,0,0.2)" },
};

export const Board: React.FC<BoardProps> = ({
  boards,
  subResults,
  activeBoard,
  currentTurn,
  winner,
  lastMove,
  onCellClick,
  mySymbol,
  disabled
}) => {
  // Determine openBoards according to rules
  const openBoards = useMemo(() => {
    if (winner) return new Set<number>();
    const allOpen = subResults
      .map((r, i) => (r ? null : i))
      .filter((i) => i !== null) as number[];

    if (activeBoard === null) return new Set<number>(allOpen);
    if (!subResults[activeBoard]) return new Set<number>([activeBoard]);
    // target board already decided -> free move on any open board
    return new Set<number>(allOpen);
  }, [activeBoard, subResults, winner]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <style>{`
        .utt-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          background: #0f0f15;
          padding: 12px;
          border-radius: 16px;
          border: 1px solid var(--border-color);
          box-shadow: 0 20px 40px rgba(0,0,0,0.5);
          width: 100%;
          max-width: 480px;
          box-sizing: border-box;
        }

        .utt-board {
          position: relative;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 5px;
          padding: 8px;
          border-radius: 12px;
          background: #14141c;
          border: 2px solid var(--border-color);
          transition: all 0.3s ease;
        }

        .utt-board-active {
          border-color: ${currentTurn === 'X' ? 'var(--nasty-color)' : 'var(--mild-color)'};
          animation: uttPulse 1.5s infinite alternate ease-in-out;
        }

        @keyframes uttPulse {
          0% { box-shadow: 0 0 4px ${currentTurn === 'X' ? 'rgba(232,160,191,0.2)' : 'rgba(255,215,0,0.15)'}; }
          100% { box-shadow: 0 0 18px ${currentTurn === 'X' ? 'rgba(232,160,191,0.6)' : 'rgba(255,215,0,0.45)'}; }
        }

        .utt-cell {
          width: 100%;
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #1d1d28;
          border: 1px solid #2d2d3d;
          border-radius: 6px;
          padding: 0;
          cursor: pointer;
          transition: background 0.2s, transform 0.1s;
        }

        .utt-cell:hover:not(:disabled) {
          background: #252535;
        }

        .utt-cell:active:not(:disabled) {
          transform: scale(0.92);
        }

        .utt-cell:disabled {
          cursor: default;
        }

        .utt-watermark {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Playfair Display', serif;
          font-size: 72px;
          font-weight: bold;
          pointer-events: none;
          z-index: 10;
          opacity: 0.22;
          animation: watermarkIn 0.3s ease-out;
        }

        @keyframes watermarkIn {
          from { transform: scale(0.6); opacity: 0; }
          to { transform: scale(1); opacity: 0.22; }
        }

        .utt-watermark-drawn {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          letter-spacing: 2px;
          color: var(--text-muted);
          pointer-events: none;
          z-index: 10;
          opacity: 0.6;
        }

        @media (max-width: 440px) {
          .utt-grid {
            gap: 8px;
            padding: 8px;
          }
          .utt-board {
            padding: 5px;
            gap: 4px;
          }
        }
      `}</style>

      <div className="utt-grid">
        {boards.map((cells, boardIdx) => {
          const result = subResults[boardIdx];
          const isOpen = openBoards.has(boardIdx);
          const isPlayable = isOpen && !disabled && !result;

          return (
            <div
              key={boardIdx}
              className={`utt-board ${isPlayable ? 'utt-board-active' : ''}`}
              style={{
                opacity: result ? 0.45 : 1,
              }}
            >
              {result && result.player !== "DRAW" && (
                <div
                  className="utt-watermark"
                  style={{
                    color: PLAYER_META[result.player].color,
                  }}
                >
                  {result.player}
                </div>
              )}
              {result && result.player === "DRAW" && (
                <div className="utt-watermark-drawn">
                  DRAWN
                </div>
              )}

              {cells.map((val, cellIdx) => {
                const isLast = lastMove && lastMove.boardIdx === boardIdx && lastMove.cellIdx === cellIdx;
                const cellClickable = isPlayable && !val;

                return (
                  <button
                    key={cellIdx}
                    disabled={!cellClickable}
                    onClick={() => onCellClick(boardIdx, cellIdx)}
                    className="utt-cell"
                    style={{
                      borderColor: isLast ? 'var(--accent-color)' : '#2d2d3d',
                      boxShadow: isLast ? '0 0 8px var(--accent-color)' : 'none',
                    }}
                  >
                    {val === 'X' && <XMark />}
                    {val === 'O' && <OMark />}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

function XMark() {
  return (
    <svg viewBox="0 0 60 60" style={{ width: '82%', height: '82%' }} className="popIn">
      <line x1="16" y1="16" x2="44" y2="44" stroke="var(--nasty-color)" strokeWidth="6" strokeLinecap="round"
        style={{ strokeDasharray: 45, strokeDashoffset: 45, animation: "drawLine 0.25s ease-out forwards" }} />
      <line x1="44" y1="16" x2="16" y2="44" stroke="var(--nasty-color)" strokeWidth="6" strokeLinecap="round"
        style={{ strokeDasharray: 45, strokeDashoffset: 45, animation: "drawLine 0.25s ease-out 0.08s forwards" }} />
    </svg>
  );
}

function OMark() {
  return (
    <svg viewBox="0 0 60 60" style={{ width: '82%', height: '82%' }} className="popIn">
      <circle cx="30" cy="30" r="16" fill="none" stroke="var(--mild-color)" strokeWidth="6" strokeLinecap="round"
        style={{ strokeDasharray: 114, strokeDashoffset: 114, animation: "drawCircle 0.32s ease-out forwards" }} />
    </svg>
  );
}

export default Board;
