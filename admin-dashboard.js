#!/usr/bin/env node

/**
 * Admin Dashboard for Subject Rating App
 * Displays temporal usage statistics with colors
 */

// Try .env.production first, then .env.local
require('dotenv').config({ path: '.env.production' });
if (!process.env.KV_REST_API_URL) {
  require('dotenv').config({ path: '.env.local' });
}

// Colors
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
};

// Box drawing
const box = {
  tl: '╔', tr: '╗', bl: '╚', br: '╝',
  h: '═', v: '║',
};

// Upstash REST API client
class UpstashClient {
  constructor(url, token) {
    this.url = url;
    this.token = token;
  }

  async execute(...commands) {
    const response = await fetch(`${this.url}/pipeline`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands.map(cmd => cmd)),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const results = await response.json();
    return results.map(r => r.result);
  }

  async keys(pattern) {
    const [result] = await this.execute(['KEYS', pattern]);
    return result || [];
  }

  async mget(...keys) {
    if (keys.length === 0) return [];
    const [result] = await this.execute(['MGET', ...keys]);
    return result || [];
  }
}

// Helper functions
function printHeader(text) {
  const width = 80;
  const padding = Math.floor((width - text.length - 2) / 2);
  const line = box.h.repeat(78);

  console.log(`\n${colors.cyan}${box.tl}${line}${box.tr}${colors.reset}`);
  console.log(`${colors.cyan}${box.v}${colors.reset}${colors.bold}${colors.white}${' '.repeat(padding)}${text}${' '.repeat(width - text.length - padding - 2)}${colors.reset}${colors.cyan}${box.v}${colors.reset}`);
  console.log(`${colors.cyan}${box.bl}${line}${box.br}${colors.reset}\n`);
}

function printSection(text) {
  console.log(`\n${colors.bold}${colors.magenta}▓▓▓ ${text}${colors.reset}`);
  console.log(`${colors.gray}${'─'.repeat(80)}${colors.reset}`);
}

function printMetric(label, value, color = colors.white) {
  const paddedLabel = label.padStart(30);
  console.log(`${colors.dim}${paddedLabel}:${colors.reset} ${colors.bold}${color}${value}${colors.reset}`);
}

function formatTime(timestamp) {
  if (!timestamp) return 'Never';
  const date = new Date(parseInt(timestamp));
  return date.toLocaleString('en-US', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(timestamp) {
  const date = new Date(parseInt(timestamp));
  return date.toISOString().split('T')[0];
}

function timeAgo(timestamp) {
  if (!timestamp) return 'Never';

  const now = Date.now();
  const diff = Math.floor((now - parseInt(timestamp)) / 1000);

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// Fetch subject names
async function fetchSubjectNames() {
  try {
    // Try API first
    const response = await fetch('https://ceitba.org.ar/api/v1/scheduler/subjects?plan=S10-Rev23');
    if (!response.ok) throw new Error('Network error');
    const data = await response.json();

    const subjectMap = new Map();
    for (const categoryKey in data) {
      const category = data[categoryKey];
      for (const yearKey in category) {
        const year = category[yearKey];
        for (const semesterKey in year) {
          const subjects = year[semesterKey];
          for (const subject of subjects) {
            subjectMap.set(subject.subject_id, subject.name);
          }
        }
      }
    }
    return subjectMap;
  } catch (error) {
    // Fallback to local file
    try {
      const fs = require('fs');
      const path = require('path');
      const fallbackPath = path.join(__dirname, 'api/v1/S10-Rev23.json');
      const fallbackData = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));

      const subjectMap = new Map();
      for (const categoryKey in fallbackData) {
        const category = fallbackData[categoryKey];
        for (const yearKey in category) {
          const year = category[yearKey];
          for (const semesterKey in year) {
            const subjects = year[semesterKey];
            for (const subject of subjects) {
              subjectMap.set(subject.subject_id, subject.name);
            }
          }
        }
      }
      return subjectMap;
    } catch (fallbackError) {
      console.warn('Could not load subject names from fallback');
      return new Map();
    }
  }
}

async function main() {
  // Connect to Upstash
  const apiUrl = process.env.KV_REST_API_URL;
  const apiToken = process.env.KV_REST_API_TOKEN;

  if (!apiUrl || !apiToken) {
    console.error(`${colors.red}Error: Missing KV_REST_API_URL or KV_REST_API_TOKEN in .env${colors.reset}`);
    process.exit(1);
  }

  const kv = new UpstashClient(apiUrl, apiToken);

  // Clear screen and print header
  console.clear();
  console.log(`${colors.bold}${colors.cyan}`);
  console.log(`
   _____ __  ______  _____________ ______   ___    ____  __  _______  ____  ___    ____  ____
  / ___// / / / __ )/ / ____/ ___//_  __/  /   |  / __ \\/  |/  /  _/ / __ \\/ _ \\  / __ \\/ __ )
  \\__ \\/ / / / __  / / __/ / /__    / /    / /| | / / / / /|_/ // /  / / / / __ \\ / /_/ / __  |
 ___/ / /_/ / /_/ / / /___/ /___   / /    / ___ |/ /_/ / /  / // /  / /_/ / /_/ // _, _/ /_/ /
/____/\\____/_____/_/_____/\\____/  /_/    /_/  |_/_____/_/  /_/___/ /_____/_____//_/ |_/_____/
  `);
  console.log(colors.reset);

  console.log(`${colors.gray}Generated: ${new Date().toLocaleString()}${colors.reset}`);
  console.log(`${colors.gray}Database: Upstash Redis${colors.reset}\n`);

  // Fetch subject names
  console.log(`${colors.dim}Fetching subject names...${colors.reset}`);
  const subjectNames = await fetchSubjectNames();

  // Fetch all subject keys
  const likeKeys = await kv.keys('subject:*:likes');
  const subjectIds = likeKeys.map(key => key.replace('subject:', '').replace(':likes', ''));

  if (subjectIds.length === 0) {
    console.log(`\n${colors.yellow}No data found in database.${colors.reset}`);
    return;
  }

  console.log(`${colors.dim}Analyzing ${subjectIds.length} subjects...${colors.reset}`);

  // Fetch all data
  const allComments = [];
  const subjectData = [];

  for (let i = 0; i < subjectIds.length; i += 50) {
    const batch = subjectIds.slice(i, i + 50);
    const keys = batch.flatMap(id => [
      `subject:${id}:likes`,
      `subject:${id}:dislikes`,
      `subject:${id}:comments`,
    ]);

    const values = await kv.mget(...keys);

    for (let j = 0; j < batch.length; j++) {
      const subjectId = batch[j];
      const likes = parseInt(values[j * 3] || '0');
      const dislikes = parseInt(values[j * 3 + 1] || '0');
      const commentsJson = values[j * 3 + 2];

      let comments = [];
      if (commentsJson) {
        try {
          comments = JSON.parse(commentsJson);
        } catch (e) {}
      }

      const subjectName = subjectNames.get(subjectId) || subjectId;

      subjectData.push({
        id: subjectId,
        name: subjectName,
        likes,
        dislikes,
        comments: comments.length,
      });

      // Collect all comments with subject info
      for (const comment of comments) {
        allComments.push({
          ...comment,
          subjectId,
          subjectName,
        });
      }
    }
  }

  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

  // Time-based statistics
  printHeader('USAGE OVERVIEW');

  const commentsLast24h = allComments.filter(c => c.timestamp > oneDayAgo).length;
  const commentsLast7d = allComments.filter(c => c.timestamp > oneWeekAgo).length;
  const commentsLast30d = allComments.filter(c => c.timestamp > oneMonthAgo).length;

  const totalLikes = subjectData.reduce((sum, s) => sum + s.likes, 0);
  const totalDislikes = subjectData.reduce((sum, s) => sum + s.dislikes, 0);
  const totalVotes = totalLikes + totalDislikes;

  printMetric('Total Comments (All Time)', allComments.length, colors.white);
  printMetric('Comments (Last 24 hours)', commentsLast24h, colors.green);
  printMetric('Comments (Last 7 days)', commentsLast7d, colors.cyan);
  printMetric('Comments (Last 30 days)', commentsLast30d, colors.blue);
  console.log();
  printMetric('Total Votes (All Time)', totalVotes, colors.white);
  printMetric('Total Likes', totalLikes, colors.green);
  printMetric('Total Dislikes', totalDislikes, colors.red);

  // Activity per day (last 30 days)
  printSection('DAILY ACTIVITY (Last 30 Days)');

  const dailyStats = {};
  for (let i = 0; i < 30; i++) {
    const date = new Date(now - i * 24 * 60 * 60 * 1000);
    const dateStr = date.toISOString().split('T')[0];
    dailyStats[dateStr] = {
      comments: 0,
      subjects: new Set(),
    };
  }

  for (const comment of allComments) {
    const dateStr = formatDate(comment.timestamp);
    if (dailyStats[dateStr]) {
      dailyStats[dateStr].comments++;
      dailyStats[dateStr].subjects.add(comment.subjectId);
    }
  }

  const sortedDates = Object.keys(dailyStats).sort().reverse();
  const maxComments = Math.max(...Object.values(dailyStats).map(d => d.comments), 1);

  console.log();
  for (const date of sortedDates.slice(0, 14)) {
    const stats = dailyStats[date];
    const barLen = Math.floor((stats.comments * 40) / maxComments);
    const bar = '▓'.repeat(barLen) + '░'.repeat(40 - barLen);

    const dayLabel = date === sortedDates[0] ? 'Today' :
                     date === sortedDates[1] ? 'Yesterday' :
                     new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    console.log(`${colors.dim}${dayLabel.padEnd(18)}${colors.reset} ${colors.cyan}${bar}${colors.reset} ${colors.bold}${stats.comments}${colors.reset} ${colors.gray}comments on ${stats.subjects.size} subjects${colors.reset}`);
  }

  // Recent comments with full details
  printSection('RECENT COMMENTS (Last 20)');

  const recentComments = allComments
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 20);

  if (recentComments.length > 0) {
    console.log();
    for (const comment of recentComments) {
      const timeStr = timeAgo(comment.timestamp);
      const dateStr = formatTime(comment.timestamp);
      const subjectLabel = `${comment.subjectId} - ${comment.subjectName}`;

      if (comment.hidden) {
        console.log(`${colors.gray}[HIDDEN]${colors.reset} ${colors.dim}${timeStr}${colors.reset}`);
      } else {
        console.log(`${colors.cyan}${subjectLabel}${colors.reset}`);
        console.log(`  ${colors.gray}${dateStr} (${timeStr})${colors.reset} ${colors.dim}❤️  ${comment.likes || 0}${colors.reset}`);
      }

      // Show full comment text
      console.log(`  ${colors.white}"${comment.text}"${colors.reset}`);
      console.log();
    }
  } else {
    console.log(`${colors.gray}No comments yet.${colors.reset}`);
  }

  // Comments by subject (last 7 days)
  printSection('ACTIVE SUBJECTS (Last 7 Days)');

  const subjectActivity = new Map();
  for (const comment of allComments) {
    if (comment.timestamp > oneWeekAgo) {
      if (!subjectActivity.has(comment.subjectId)) {
        subjectActivity.set(comment.subjectId, {
          name: comment.subjectName,
          comments: 0,
        });
      }
      subjectActivity.get(comment.subjectId).comments++;
    }
  }

  const sortedSubjects = Array.from(subjectActivity.entries())
    .sort((a, b) => b[1].comments - a[1].comments)
    .slice(0, 15);

  if (sortedSubjects.length > 0) {
    console.log();
    const maxActivity = sortedSubjects[0][1].comments;
    for (const [subjectId, data] of sortedSubjects) {
      const barLen = Math.floor((data.comments * 30) / maxActivity);
      const bar = '█'.repeat(barLen) + '░'.repeat(30 - barLen);
      const label = `${subjectId} - ${data.name}`;
      console.log(`${colors.dim}${label}${colors.reset}`);
      console.log(`  ${colors.yellow}${bar}${colors.reset} ${colors.bold}${data.comments}${colors.reset} ${colors.gray}comments${colors.reset}`);
    }
  } else {
    console.log(`${colors.gray}No activity in the last 7 days.${colors.reset}`);
  }

  // Comments by day of week
  printSection('ACTIVITY BY DAY OF WEEK');

  const dayOfWeek = {
    0: { name: 'Sunday', count: 0 },
    1: { name: 'Monday', count: 0 },
    2: { name: 'Tuesday', count: 0 },
    3: { name: 'Wednesday', count: 0 },
    4: { name: 'Thursday', count: 0 },
    5: { name: 'Friday', count: 0 },
    6: { name: 'Saturday', count: 0 },
  };

  for (const comment of allComments) {
    const day = new Date(comment.timestamp).getDay();
    dayOfWeek[day].count++;
  }

  const maxDayCount = Math.max(...Object.values(dayOfWeek).map(d => d.count), 1);

  console.log();
  for (let i = 1; i <= 7; i++) {
    const day = i % 7;
    const data = dayOfWeek[day];
    const barLen = Math.floor((data.count * 40) / maxDayCount);
    const bar = '▓'.repeat(barLen) + '░'.repeat(40 - barLen);
    console.log(`${colors.dim}${data.name.padEnd(12)}${colors.reset} ${colors.cyan}${bar}${colors.reset} ${colors.bold}${data.count}${colors.reset} ${colors.gray}comments${colors.reset}`);
  }

  // Activity by hour of day
  printSection('ACTIVITY BY HOUR OF DAY');

  const hourlyActivity = Array(24).fill(0);
  for (const comment of allComments) {
    const hour = new Date(comment.timestamp).getHours();
    hourlyActivity[hour]++;
  }

  const maxHourly = Math.max(...hourlyActivity, 1);

  console.log();
  for (let hour = 0; hour < 24; hour++) {
    const count = hourlyActivity[hour];
    const barLen = Math.floor((count * 40) / maxHourly);
    const bar = '▓'.repeat(barLen) + '░'.repeat(40 - barLen);
    const hourStr = `${hour.toString().padStart(2, '0')}:00`;
    console.log(`${colors.dim}${hourStr}${colors.reset} ${colors.green}${bar}${colors.reset} ${colors.bold}${count}${colors.reset}`);
  }

  // User engagement stats
  printSection('USER ENGAGEMENT');

  const ipVoteKeys = await kv.keys('ip-vote:*');
  const fpVoteKeys = await kv.keys('fp-vote:*');
  const uniqueIps = new Set(ipVoteKeys.map(k => k.split(':')[1])).size;
  const uniqueFps = new Set(fpVoteKeys.map(k => k.split(':')[1])).size;

  console.log();
  printMetric('Unique Users (by IP)', uniqueIps, colors.cyan);
  printMetric('Unique Users (by Fingerprint)', uniqueFps, colors.cyan);
  if (uniqueIps > 0) {
    printMetric('Avg Comments per User', (allComments.length / uniqueIps).toFixed(2), colors.yellow);
    printMetric('Avg Votes per User', (totalVotes / uniqueIps).toFixed(2), colors.yellow);
  }

  // Moderation stats
  printSection('MODERATION STATS');

  const visibleComments = allComments.filter(c => !c.hidden).length;
  const hiddenComments = allComments.length - visibleComments;

  const reportKeys = await kv.keys('comment:*:reports');
  let totalReports = 0;
  if (reportKeys.length > 0) {
    const reportValues = await kv.mget(...reportKeys);
    for (const val of reportValues) {
      totalReports += parseInt(val || '0');
    }
  }

  console.log();
  printMetric('Total Comments', allComments.length, colors.white);
  printMetric('Visible Comments', visibleComments, colors.green);
  printMetric('Hidden Comments', hiddenComments, colors.red);
  printMetric('Total Reports Filed', totalReports, colors.yellow);
  if (reportKeys.length > 0) {
    printMetric('Comments with Reports', reportKeys.length, colors.yellow);
  }

  // Footer
  printHeader('END OF REPORT');

  console.log(`${colors.gray}Tip: Run 'pnpm dashboard' to view this report anytime!${colors.reset}\n`);
}

main().catch(err => {
  console.error(`${colors.red}Error:${colors.reset}`, err.message);
  process.exit(1);
});
