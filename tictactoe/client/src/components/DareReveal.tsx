import React, { useState, useEffect } from 'react';
import { GameState, Symbol, DareStatus } from '../types';
import { socket } from '../socket';

interface DareRevealProps {
  gameState: GameState;
  mySymbol: Symbol;
  onStatusUpdate: (status: DareStatus, response?: string) => void;
  onRematch: () => void;
  onReturnHome: () => void;
}

const DareReveal: React.FC<DareRevealProps> = ({ gameState, mySymbol, onStatusUpdate, onRematch, onReturnHome }) => {
  const [typewritten, setTypewritten] = useState("");
  const [draft, setDraft] = useState("");
  const [responseDraft, setResponseDraft] = useState("");
  const { tier, currentDare, dareFor, dareStatus, scores, dareSent, dareResponse } = gameState;

  useEffect(() => {
    if (!dareSent) return;
    setTypewritten("");
    let i = 0;
    const speed = tier === 'mild' ? 38 : tier === 'spicy' ? 55 : 80;
    const interval = setInterval(() => {
      setTypewritten(currentDare.slice(0, i + 1));
      i++;
      if (i >= currentDare.length) clearInterval(interval);
    }, speed);
    return () => clearInterval(interval);
  }, [currentDare, tier, dareSent]);

  const tierColors = { mild: "#FFD700", spicy: "#FF8C42", nasty: "#E8A0BF" };
  const tierEmoji = { mild: "🟡", spicy: "🟠", nasty: "🔴" };
  const tierColor = tierColors[tier || 'mild'];

  const isMyDare = dareFor === mySymbol; // true if I am the loser
  const winnerSymbol = dareFor === 'X' ? 'O' : 'X';

  const handleGetRandom = () => {
    socket.emit("request_random_dare", (res: { dare: string }) => {
      if (res && res.dare) {
        setDraft(res.dare);
      }
    });
  };

  const handleSend = () => {
    if (!draft.trim()) return;
    socket.emit("send_dare", { dare: draft.trim() });
  };

  return (
    <div style={{
      width: "100%",
      maxWidth: 480,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 24,
      padding: "40px 20px",
      margin: "0 auto",
      boxSizing: "border-box"
    }}>
      {tier === 'nasty' && <div className="nasty-spotlight" />}
      <div className="playfair" style={{ fontSize: 14, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 3 }}>
        dare for player {dareFor} {isMyDare ? "(You)" : ""}
      </div>

      <div style={{
        border: `1px solid ${tierColor}`,
        borderRadius: 100,
        padding: "4px 16px",
        fontSize: 13,
        color: tierColor
      }}>
        {tierEmoji[tier || 'mild']} {tier}
      </div>

      {/* Phase 1: Drafting Phase */}
      {!dareSent ? (
        isMyDare ? (
          // Loser waiting view
          <div className="card" style={{
            padding: "48px 32px",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 24,
          }}>
            <div className="spinner" style={{
              width: '32px',
              height: '32px',
              border: `3px solid ${tierColor}`,
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin-dare 1.2s linear infinite'
            }}></div>
            <div className="playfair" style={{ fontSize: "22px", color: "var(--text-light)" }}>
              Awaiting your dare...
            </div>
            <p style={{ color: "var(--text-dim)", fontSize: 14, maxWidth: "300px" }}>
              Player {winnerSymbol} is carefully crafting a custom dare for you. Get ready!
            </p>
          </div>
        ) : (
          // Winner drafting view
          <div className="card" style={{
            padding: "36px 32px",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}>
            <div className="playfair" style={{ fontSize: 20, textAlign: "center", color: "var(--text-light)" }}>
              Draft a Dare
            </div>
            <p style={{ color: "var(--text-dim)", fontSize: 14, textAlign: "center", marginTop: -10 }}>
              You defeated Player {dareFor}! Type a custom dare or generate a random one.
            </p>

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                tier === 'mild' ? "Type a light, funny, or embarrassing dare/truth..." :
                tier === 'spicy' ? "Type a flirty, personal, or bold dare..." :
                "Type a devious, unhinged, or nasty dare..."
              }
              maxLength={180}
              style={{
                width: "100%",
                minHeight: "100px",
                background: "rgba(0,0,0,0.3)",
                border: `1px solid ${tierColor}`,
                borderRadius: "12px",
                color: "var(--text-light)",
                padding: "16px",
                fontSize: "16px",
                fontFamily: "'DM Sans', sans-serif",
                resize: "none",
                outline: "none",
                boxShadow: "inset 0 2px 4px rgba(0,0,0,0.5)",
                lineHeight: 1.5,
              }}
            />
            <div style={{ alignSelf: "flex-end", fontSize: 12, color: "var(--text-muted)", marginTop: -10 }}>
              {draft.length}/180
            </div>

            <div style={{ display: "flex", gap: 16, width: "100%", justifyContent: "center" }}>
              <button
                onClick={handleGetRandom}
                className="primary-button"
                style={{
                  borderColor: "#666",
                  color: "#ccc",
                  fontSize: 14,
                  padding: "10px 24px"
                }}
              >
                🎲 Random Dare
              </button>
              <button
                onClick={handleSend}
                disabled={!draft.trim()}
                className={`primary-button ${tier === 'spicy' ? 'spicy-btn-pulse' : ''}`}
                style={{
                  borderColor: tierColor,
                  color: tierColor,
                  fontSize: 14,
                  padding: "10px 24px",
                  fontWeight: "bold"
                }}
              >
                Send Dare 😈
              </button>
            </div>
          </div>
        )
      ) : (
        /* Phase 2: Response Phase */
        <>
          <div className={`card ${tier === 'spicy' ? 'spicy-glow' : tier === 'nasty' ? 'nasty-glow' : ''}`} style={{
            padding: "36px 32px",
            width: "100%",
            minHeight: 140,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center"
          }}>
            <div className="playfair" style={{
              fontSize: tier === 'mild' ? "22px" : "26px",
              lineHeight: 1.6,
              color: "var(--text-light)"
            }}>
              {typewritten}<span className="cursor">|</span>
            </div>
          </div>

          {!dareStatus && isMyDare && (
            <div style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 16,
              alignItems: "center"
            }}>
              <textarea
                value={responseDraft}
                onChange={(e) => setResponseDraft(e.target.value)}
                placeholder="Type your response/confession here..."
                maxLength={180}
                style={{
                  width: "100%",
                  minHeight: "80px",
                  background: "rgba(0,0,0,0.3)",
                  border: `1px solid ${tierColor}`,
                  borderRadius: "12px",
                  color: "var(--text-light)",
                  padding: "12px",
                  fontSize: "15px",
                  fontFamily: "'DM Sans', sans-serif",
                  resize: "none",
                  outline: "none",
                  boxShadow: "inset 0 2px 4px rgba(0,0,0,0.5)",
                  lineHeight: 1.4,
                }}
              />
              <div style={{ alignSelf: "flex-end", fontSize: 11, color: "var(--text-muted)", marginTop: -12 }}>
                {responseDraft.length}/180
              </div>

              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center", width: "100%" }}>
                <button
                  onClick={() => onStatusUpdate("done", responseDraft.trim())}
                  disabled={!responseDraft.trim()}
                  className={`primary-button ${tier === 'spicy' ? 'spicy-btn-pulse' : ''}`}
                  style={{
                    borderColor: tierColor,
                    color: tierColor,
                    opacity: responseDraft.trim() ? 1 : 0.5,
                    cursor: responseDraft.trim() ? "pointer" : "not-allowed"
                  }}
                >
                  Submit Response 😈
                </button>
                <button
                  onClick={() => onStatusUpdate("chickened")}
                  className="primary-button"
                  style={{ borderColor: "#555", color: "#888" }}
                >
                  chicken out 🐔
                </button>
              </div>
            </div>
          )}

          {!dareStatus && !isMyDare && (
              <div style={{ color: "var(--text-muted)", fontStyle: "italic", textAlign: "center" }}>
                  Waiting for Player {dareFor} to respond...
              </div>
          )}

          {dareStatus && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%" }}>
              {dareStatus === "done" && dareResponse && (
                <div className="card" style={{
                  padding: "20px",
                  width: "100%",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px dashed rgba(255,255,255,0.1)",
                  borderRadius: "8px",
                  textAlign: "center"
                }}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 8 }}>
                    Player {dareFor}'s Response
                  </div>
                  <div className="playfair" style={{ fontSize: 18, color: "var(--text-light)", fontStyle: "italic" }}>
                    "{dareResponse}"
                  </div>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <div className="playfair" style={{
                    color: dareStatus === "done" ? "#E8A0BF" : "#888",
                    fontSize: 22
                }}>
                  {dareStatus === "done" ? "well played 😏" : "🐔 added to the record"}
                </div>
                <button onClick={onRematch} className="primary-button" style={{ marginTop: 24 }}>rematch →</button>
                <button onClick={onReturnHome} style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-muted)",
                    fontSize: 14,
                    marginTop: 8,
                    textDecoration: "underline",
                    cursor: "pointer"
                }}>
                    change heat level
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <div style={{ display: "flex", gap: 20, fontSize: 14, color: "var(--text-dim)", alignItems: "center", marginTop: 20 }}>
          <span>X: {scores.X} wins {scores.Xchicken > 0 ? `| 🐔×${scores.Xchicken}` : ""}</span>
          <span style={{ color: "#444" }}>·</span>
          <span>O: {scores.O} wins {scores.Ochicken > 0 ? `| 🐔×${scores.Ochicken}` : ""}</span>
      </div>

      <style>{`
        @keyframes spin-dare {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default DareReveal;
