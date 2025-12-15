
import { LeaderboardEntry } from '../types';

const STORAGE_KEY = 'neon_runner_leaderboard_db_v1';

// Simulating a database structure
interface ScoreDB {
  [username: string]: LeaderboardEntry; // Primary Key: username (unique)
}

export const loadLeaderboard = (): LeaderboardEntry[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const db: ScoreDB = JSON.parse(stored);
    // Convert map to array and sort
    return Object.values(db)
      .sort((a, b) => b.score - a.score);
      // We don't slice here to allow full data retrieval, component can slice
  } catch (e) {
    console.error("Failed to load leaderboard", e);
    return [];
  }
};

export const saveScore = (entry: LeaderboardEntry) => {
  // Simulate Database Upsert (Update if exists and score is higher, else Insert)
  const currentDBStr = localStorage.getItem(STORAGE_KEY);
  let db: ScoreDB = currentDBStr ? JSON.parse(currentDBStr) : {};

  // Normalize name to upper case for uniqueness constraint
  const key = entry.name.toUpperCase();

  if (db[key]) {
    // User exists, update only if new score is better
    if (entry.score > db[key].score) {
      db[key] = {
        ...entry,
        name: key // Ensure stored name matches key format
      };
    }
    // If new score is lower, do nothing (retain high score)
  } else {
    // New User
    db[key] = { ...entry, name: key };
  }
  
  // In a real app with 300+ concurrent users, you would POST this to an API endpoint here.
  // Example: await fetch('https://api.yourgame.com/scores', { method: 'POST', body: JSON.stringify(entry) });
  
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  
  // Return sorted list
  return Object.values(db).sort((a, b) => b.score - a.score);
};

export const getBestScore = (): number => {
  const lb = loadLeaderboard();
  return lb.length > 0 ? lb[0].score : 0;
};
