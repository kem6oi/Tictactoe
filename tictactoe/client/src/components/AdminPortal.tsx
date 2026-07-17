import React, { useState, useEffect } from 'react';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

interface AdminRoom {
  code: string;
  players: { id: string; symbol: string }[];
  tier: string | null;
  scores: {
    X: number;
    O: number;
    Xchicken: number;
    Ochicken: number;
  };
  winner: string | null;
  messagesCount: number;
  lastActivity: number;
  currentTurn: string;
  gamesPlayed: number;
  gameState: any;
  messages: { sender: string; text: string; timestamp: number }[];
}

interface AdminData {
  activeRoomsCount: number;
  activePlayersCount: number;
  lifetimeRoomsCreated: number;
  lifetimeGamesCompleted: number;
  rooms: AdminRoom[];
}

interface AdminPortalProps {
  onBackToHome: () => void;
}

const AdminPortal: React.FC<AdminPortalProps> = ({ onBackToHome }) => {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<AdminRoom | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [authHeader, setAuthHeader] = useState<string | null>(() => {
    return sessionStorage.getItem('admin_auth');
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return !!sessionStorage.getItem('admin_auth');
  });

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchStats = async (authOverride?: string) => {
    try {
      const headers: HeadersInit = {};
      const currentAuth = authOverride || authHeader;
      if (currentAuth) {
        headers['Authorization'] = currentAuth;
      }

      const res = await fetch(`${SERVER_URL}/api/admin/rooms`, { headers });

      if (res.status === 401) {
        sessionStorage.removeItem('admin_auth');
        setAuthHeader(null);
        setIsAuthenticated(false);
        setError("Session expired or invalid credentials.");
        setLoading(false);
        return;
      }

      if (!res.ok) {
        throw new Error(`Failed to fetch admin stats: ${res.statusText}`);
      }
      const json = await res.json();
      setData(json);
      setError(null);
      setIsAuthenticated(true);

      // If a room was currently selected, update its reference from the fresh data
      if (selectedRoom) {
        const updated = json.rooms.find((r: AdminRoom) => r.code === selectedRoom.code);
        if (updated) {
          setSelectedRoom(updated);
        } else {
          setSelectedRoom(null); // Room got deleted
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error fetching administration telemetry.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsername || !loginPassword) {
      setLoginError("Please enter both username and password.");
      return;
    }

    setIsSubmitting(true);
    setLoginError(null);

    try {
      const credentialsBase64 = `Basic ${btoa(`${loginUsername}:${loginPassword}`)}`;
      const res = await fetch(`${SERVER_URL}/api/admin/rooms`, {
        headers: {
          'Authorization': credentialsBase64
        }
      });

      if (res.status === 401) {
        setLoginError("Invalid username or password.");
        setIsSubmitting(false);
        return;
      }

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}: ${res.statusText}`);
      }

      const json = await res.json();

      // Success!
      sessionStorage.setItem('admin_auth', credentialsBase64);
      setAuthHeader(credentialsBase64);
      setIsAuthenticated(true);
      setData(json);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setLoginError(err.message || "Failed to authenticate with server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTerminateRoom = async (code: string) => {
    if (!window.confirm(`Are you sure you want to terminate Room ${code}? All connected players will be disconnected.`)) {
      return;
    }

    try {
      const headers: HeadersInit = {};
      if (authHeader) {
        headers['Authorization'] = authHeader;
      }
      const res = await fetch(`${SERVER_URL}/api/admin/rooms/${code}`, {
        method: 'DELETE',
        headers
      });
      if (!res.ok) {
        throw new Error(`Failed to terminate room: ${res.statusText}`);
      }
      // Re-fetch stats immediately
      await fetchStats();
      alert(`Room ${code} has been successfully terminated.`);
    } catch (err: any) {
      alert(`Error terminating room: ${err.message}`);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!autoRefresh || !isAuthenticated) return;
    const interval = setInterval(fetchStats, 5000); // refresh every 5 seconds
    return () => clearInterval(interval);
  }, [autoRefresh, selectedRoom, isAuthenticated]);

  const filteredRooms = data?.rooms.filter(room =>
    room.code.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + date.toLocaleDateString();
  };

  if (!isAuthenticated) {
    return (
      <div style={{
        backgroundColor: '#0f0f14',
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        boxSizing: 'border-box',
        backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'0.04\'/%3E%3C/svg%3E")',
        fontFamily: "'DM Sans', sans-serif",
        color: '#f0e6d3',
        width: '100%'
      }}>
        <div style={{
          backgroundColor: '#1a1a24',
          border: '1px solid #2a2a3a',
          borderRadius: '20px',
          padding: '40px',
          width: '100%',
          maxWidth: '420px',
          boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 40px rgba(255, 140, 66, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}>
          <div style={{ textAlign: 'center' }}>
            <h2 className="playfair" style={{
              fontSize: '32px',
              fontWeight: 700,
              color: '#f0e6d3',
              marginBottom: '8px',
              letterSpacing: '-0.02em'
            }}>portal login</h2>
            <p style={{ color: '#888', fontSize: '14px', lineHeight: 1.5 }}>
              Enter administrator credentials to access the management panel
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label htmlFor="username" style={{
                color: '#888',
                fontSize: '12px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Username</label>
              <input
                id="username"
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                autoComplete="username"
                style={{
                  backgroundColor: '#0f0f14',
                  border: '1px solid #2a2a3a',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  color: '#f0e6d3',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s'
                }}
                className="admin-input"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label htmlFor="password" style={{
                color: '#888',
                fontSize: '12px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Password</label>
              <input
                id="password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
                style={{
                  backgroundColor: '#0f0f14',
                  border: '1px solid #2a2a3a',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  color: '#f0e6d3',
                  fontSize: '14px',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s'
                }}
                className="admin-input"
              />
            </div>

            {loginError && (
              <div style={{
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid #ef4444',
                borderRadius: '8px',
                padding: '12px',
                color: '#fca5a5',
                fontSize: '13px',
                textAlign: 'center',
                lineHeight: 1.4
              }}>
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid var(--spicy-color)',
                color: 'var(--spicy-color)',
                padding: '14px',
                borderRadius: '100px',
                fontSize: '15px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                marginTop: '8px',
                width: '100%'
              }}
              className="admin-login-btn"
            >
              {isSubmitting ? 'Authenticating...' : 'Sign In →'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '8px' }}>
            <button
              onClick={onBackToHome}
              style={{
                background: 'none',
                border: 'none',
                color: '#666',
                fontSize: '13px',
                textDecoration: 'underline',
                cursor: 'pointer',
                transition: 'color 0.2s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#888')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#666')}
            >
              ← Back to game home
            </button>
          </div>
        </div>

        <style>{`
          .admin-input:focus {
            border-color: var(--spicy-color) !important;
            box-shadow: 0 0 10px rgba(255, 140, 66, 0.15) !important;
          }
          .admin-login-btn:hover:not(:disabled) {
            background-color: rgba(255, 140, 66, 0.1) !important;
            transform: translateY(-2px);
            box-shadow: 0 0 20px rgba(255, 140, 66, 0.2) !important;
          }
          .admin-login-btn:disabled {
            opacity: 0.5;
            cursor: default;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div style={{
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      color: '#e2e8f0',
      backgroundColor: '#0f172a',
      minHeight: '100vh',
      padding: '40px 24px',
      boxSizing: 'border-box',
      width: '100%'
    }}>
      {/* Header Area */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid #1e293b',
        paddingBottom: '24px',
        marginBottom: '32px'
      }}>
        <div>
          <h1 style={{
            fontSize: '28px',
            fontWeight: 700,
            margin: 0,
            color: '#f8fafc',
            letterSpacing: '-0.025em'
          }}>Management Portal</h1>
          <p style={{ margin: '4px 0 0 0', color: '#94a3b8', fontSize: '14px' }}>
            System overview, active telemetry and room control.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => fetchStats()}
            style={{
              padding: '8px 16px',
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '6px',
              color: '#f8fafc',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background-color 0.1s'
            }}
          >
            Refresh Now
          </button>
          <button
            onClick={() => {
              sessionStorage.removeItem('admin_auth');
              setAuthHeader(null);
              setIsAuthenticated(false);
              setData(null);
              setError(null);
            }}
            style={{
              padding: '8px 16px',
              backgroundColor: '#334155',
              border: '1px solid #475569',
              borderRadius: '6px',
              color: '#cbd5e1',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            Log Out
          </button>
          <button
            onClick={onBackToHome}
            style={{
              padding: '8px 16px',
              backgroundColor: '#ef4444',
              border: 'none',
              borderRadius: '6px',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            Exit Portal
          </button>
        </div>
      </div>

      {error && (
        <div style={{
          backgroundColor: '#451a03',
          border: '1px solid #78350f',
          color: '#fef3c7',
          padding: '16px',
          borderRadius: '8px',
          marginBottom: '24px',
          fontSize: '14px'
        }}>
          {error}
        </div>
      )}

      {/* Metrics Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '20px',
        marginBottom: '32px'
      }}>
        {[
          { title: 'Active Rooms', value: data?.activeRoomsCount ?? '-', color: '#3b82f6', icon: '📁' },
          { title: 'Active Players', value: data?.activePlayersCount ?? '-', color: '#10b981', icon: '👤' },
          { title: 'Lifetime Rooms Created', value: data?.lifetimeRoomsCreated ?? '-', color: '#8b5cf6', icon: '✨' },
          { title: 'Lifetime Games Completed', value: data?.lifetimeGamesCompleted ?? '-', color: '#f59e0b', icon: '🏆' }
        ].map((m, idx) => (
          <div key={idx} style={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '12px',
            padding: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ color: '#94a3b8', fontSize: '13px', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {m.title}
              </div>
              <div style={{ fontSize: '32px', fontWeight: 700, marginTop: '8px', color: '#f8fafc' }}>
                {m.value}
              </div>
            </div>
            <div style={{
              fontSize: '24px',
              width: '48px',
              height: '48px',
              borderRadius: '10px',
              backgroundColor: '#0f172a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `1px solid #334155`
            }}>
              {m.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Area */}
      <div style={{
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
      }}>
        {/* Controls */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc' }}>Active Room Telemetry</span>
            <span style={{
              fontSize: '11px',
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              padding: '2px 8px',
              borderRadius: '100px',
              color: '#3b82f6',
              fontWeight: 500
            }}>
              {filteredRooms.length} room(s)
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#94a3b8', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                style={{ cursor: 'pointer' }}
              />
              Auto-refresh (5s)
            </label>
            <input
              type="text"
              placeholder="Filter by Room Code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '8px 12px',
                color: '#f8fafc',
                fontSize: '13px',
                width: '200px',
                outline: 'none'
              }}
            />
          </div>
        </div>

        {/* Rooms Table */}
        {loading && !data ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>Loading server statistics...</div>
        ) : filteredRooms.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8', border: '1px dashed #334155', borderRadius: '8px' }}>
            No rooms found matching the query.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #334155', color: '#94a3b8', fontWeight: 600 }}>
                  <th style={{ padding: '12px 8px' }}>Code</th>
                  <th style={{ padding: '12px 8px' }}>Players</th>
                  <th style={{ padding: '12px 8px' }}>Tier</th>
                  <th style={{ padding: '12px 8px' }}>Scores (X vs O)</th>
                  <th style={{ padding: '12px 8px' }}>Chickens (X vs O)</th>
                  <th style={{ padding: '12px 8px' }}>Chat Messages</th>
                  <th style={{ padding: '12px 8px' }}>Last Activity</th>
                  <th style={{ padding: '12px 8px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRooms.map((room) => (
                  <tr key={room.code} style={{ borderBottom: '1px solid #1e293b', transition: 'background-color 0.1s' }} className="admin-tr-hover">
                    <td style={{ padding: '14px 8px', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '14px', color: '#3b82f6' }}>
                      {room.code}
                    </td>
                    <td style={{ padding: '14px 8px' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {room.players.length === 0 ? (
                          <span style={{ color: '#64748b' }}>Empty</span>
                        ) : (
                          room.players.map(p => (
                            <span key={p.id} style={{
                              backgroundColor: '#0f172a',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              border: '1px solid #334155',
                              color: p.symbol === 'X' ? '#f43f5e' : '#eab308'
                            }}>
                              {p.symbol}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '14px 8px', textTransform: 'capitalize' }}>
                      {room.tier ? (
                        <span style={{
                          color: room.tier === 'mild' ? '#eab308' : room.tier === 'spicy' ? '#f97316' : '#ef4444',
                          fontWeight: 600
                        }}>
                          {room.tier}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>Undecided</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 8px', fontWeight: 500 }}>
                      <span style={{ color: '#f43f5e' }}>{room.scores.X}</span>
                      <span style={{ color: '#64748b', margin: '0 4px' }}>-</span>
                      <span style={{ color: '#eab308' }}>{room.scores.O}</span>
                    </td>
                    <td style={{ padding: '14px 8px', fontWeight: 500 }}>
                      <span style={{ color: '#f43f5e' }}>{room.scores.Xchicken}</span>
                      <span style={{ color: '#64748b', margin: '0 4px' }}>-</span>
                      <span style={{ color: '#eab308' }}>{room.scores.Ochicken}</span>
                    </td>
                    <td style={{ padding: '14px 8px', color: '#cbd5e1' }}>
                      {room.messagesCount} msgs
                    </td>
                    <td style={{ padding: '14px 8px', color: '#94a3b8' }}>
                      {formatTime(room.lastActivity)}
                    </td>
                    <td style={{ padding: '14px 8px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button
                          onClick={() => setSelectedRoom(room)}
                          style={{
                            padding: '4px 10px',
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '4px',
                            color: '#cbd5e1',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          Inspect
                        </button>
                        <button
                          onClick={() => handleTerminateRoom(room.code)}
                          style={{
                            padding: '4px 10px',
                            backgroundColor: '#7f1d1d',
                            border: '1px solid #b91c1c',
                            borderRadius: '4px',
                            color: '#fca5a5',
                            fontSize: '12px',
                            cursor: 'pointer'
                          }}
                        >
                          Terminate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Modal */}
      {selectedRoom && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '12px',
            width: '100%',
            maxWidth: '850px',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)'
          }}>
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #334155',
              padding: '16px 24px'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
                  Inspection: Room {selectedRoom.code}
                </h3>
                <p style={{ margin: '2px 0 0 0', color: '#94a3b8', fontSize: '12px' }}>
                  Detailed telemetry view and audit logs.
                </p>
              </div>
              <button
                onClick={() => setSelectedRoom(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  fontSize: '20px',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{
              padding: '24px',
              overflowY: 'auto',
              flex: 1,
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '24px'
            }}>
              {/* Left Column: Room Summary & Chat Audit */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 600, color: '#cbd5e1' }}>Room Summary</h4>
                  <div style={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '14px',
                    fontSize: '13px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>Status:</span>
                      <span style={{ fontWeight: 'bold', color: selectedRoom.winner ? '#ef4444' : '#10b981' }}>
                        {selectedRoom.winner ? `Ended (Won by ${selectedRoom.winner})` : 'In Progress'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>Heat level (Tier):</span>
                      <span style={{ textTransform: 'capitalize', fontWeight: 'bold' }}>{selectedRoom.tier || 'Undecided'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>Current Turn:</span>
                      <span style={{ fontWeight: 'bold', color: selectedRoom.currentTurn === 'X' ? '#f43f5e' : '#eab308' }}>
                        Player {selectedRoom.currentTurn}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#94a3b8' }}>Total Games Completed:</span>
                      <span style={{ fontWeight: 'bold', color: '#f8fafc' }}>{selectedRoom.gamesPlayed}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 600, color: '#cbd5e1' }}>Chat Logs Audit</h4>
                  <div style={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '12px',
                    height: '220px',
                    overflowY: 'auto',
                    fontSize: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    {selectedRoom.messages.length === 0 ? (
                      <div style={{ color: '#64748b', textAlign: 'center', padding: '40px 0' }}>No messages sent in this room.</div>
                    ) : (
                      selectedRoom.messages.map((msg, idx) => (
                        <div key={idx} style={{
                          borderBottom: '1px solid #1e293b',
                          paddingBottom: '6px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                            <strong style={{ color: msg.sender === 'X' ? '#f43f5e' : '#eab308' }}>Player {msg.sender}</strong>
                            <span style={{ color: '#64748b', fontSize: '10px' }}>{new Date(msg.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <div style={{ color: '#cbd5e1' }}>{msg.text}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: GameState JSON dump */}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: 600, color: '#cbd5e1' }}>Raw GameState Schema</h4>
                <pre style={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '14px',
                  margin: 0,
                  fontSize: '11px',
                  fontFamily: 'monospace',
                  overflow: 'auto',
                  flex: 1,
                  color: '#34d399',
                  lineHeight: 1.5
                }}>
                  {JSON.stringify(selectedRoom.gameState, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{
              borderTop: '1px solid #334155',
              padding: '14px 24px',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px'
            }}>
              <button
                onClick={() => handleTerminateRoom(selectedRoom.code)}
                style={{
                  padding: '6px 14px',
                  backgroundColor: '#7f1d1d',
                  border: '1px solid #b91c1c',
                  borderRadius: '6px',
                  color: '#fca5a5',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Terminate Room
              </button>
              <button
                onClick={() => setSelectedRoom(null)}
                style={{
                  padding: '6px 14px',
                  backgroundColor: '#334155',
                  border: 'none',
                  borderRadius: '6px',
                  color: '#f8fafc',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global CSS for hover effects */}
      <style>{`
        .admin-tr-hover:hover {
          background-color: #1e293b90 !important;
        }
      `}</style>
    </div>
  );
};

export default AdminPortal;
