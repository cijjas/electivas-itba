import type { ApiResponse, Subject } from './types';
import fallbackData from '@/api/v1/S10-Rev23.json';
import { getKnownSubjects, saveKnownSubjects } from '@/lib/kv';

// Simple in-memory cache for fetched data to avoid re-fetching on every call during a short period.
// For a production app, consider a more robust caching strategy or ISR.
let allSubjectsData: ApiResponse | null = null;
let lastFetchTimestamp = 0;
const CACHE_DURATION = 3600 * 1000; // 1 hour in milliseconds

function shouldSaveKnownSubjects(
  storedElectivas: Subject[],
  mergedSubjects: Subject[],
): boolean {
  if (storedElectivas.length !== mergedSubjects.length) {
    return true;
  }

  const storedById = new Map(
    storedElectivas.map(subject => [subject.subject_id, subject]),
  );

  return mergedSubjects.some(subject => {
    const stored = storedById.get(subject.subject_id);
    return (
      !stored ||
      stored.name !== subject.name ||
      stored.credits !== subject.credits ||
      stored.section !== subject.section ||
      stored.isHistorical !== subject.isHistorical
    );
  });
}

// Fetches all subject data from the CEITBA scheduler API.
// Uses in-memory caching to avoid repeated requests within a 1-hour window.
// Throws an error if the API request fails.
export async function fetchAllSubjects(): Promise<ApiResponse> {
  const now = Date.now();
  if (allSubjectsData && now - lastFetchTimestamp < CACHE_DURATION) {
    return allSubjectsData;
  }

  try {
    const response = await fetch(
      'https://ceitba.org.ar/api/v1/subjects?plan=S10-Rev23',
    );
    if (!response.ok) throw new Error('Network error');
    allSubjectsData = await response.json();
  } catch (error) {
    console.warn('Using fallback subjects due to fetch failure:', error);
    allSubjectsData = fallbackData;
  }

  lastFetchTimestamp = now;
  return allSubjectsData!;
}

// Returns the list of elective subjects from the API response combined with historical data from Redis.
// Specifically extracts data from the "Electivas" > "0" > "0" path.
// Merges standard source (API/Fallback) with Redis cache to ensure no subjects are lost.
export async function getElectivas(): Promise<Subject[]> {
  let currentElectivas: Subject[] = [];

  // 1. Get from API or Fallback
  try {
    const data = await fetchAllSubjects();
    // The structure for Electivas is data.Electivas["0"]["0"]
    currentElectivas = data.Electivas?.['0']?.['0'] || [];
  } catch (error) {
    console.error('Error fetching electivas from source:', error);
    currentElectivas = [];
  }

  // 2. Get from Redis (History)
  let storedElectivas: Subject[] = [];
  try {
    storedElectivas = await getKnownSubjects();
  } catch (error) {
    console.error('Error reading known subjects from KV:', error);
  }

  // 3. Merge: History + Current
  // Use a Map to deduplicate by subject_id.
  // We prefer 'current' data as it is more up-to-date (e.g. schedule changes),
  // but we keep 'stored' data if the subject is missing from current (zombie subject).
  const subjectsMap = new Map<string, Subject>();

  // Add stored first, mark as historical by default
  storedElectivas.forEach(s => subjectsMap.set(s.subject_id, { ...s, isHistorical: true }));

  // Overwrite/Add current, mark as active (not historical)
  currentElectivas.forEach(s => subjectsMap.set(s.subject_id, { ...s, isHistorical: false }));

  const mergedSubjects = Array.from(subjectsMap.values());

  // 4. Save updated list back to Redis
  if (
    mergedSubjects.length > 0 &&
    shouldSaveKnownSubjects(storedElectivas, mergedSubjects)
  ) {
    try {
      // Fire and forget-ish, but awaiting to be safe in serverless
      await saveKnownSubjects(mergedSubjects);
    } catch (error) {
      console.error('Error saving known subjects to KV:', error);
    }
  }

  return mergedSubjects;
}

// Finds and returns a subject by its subject_id.
// First checks the live API/Fallback data.
// If not found, checks the Redis historical cache (for discontinued electives).
export async function getSubjectById(
  subjectId: string,
): Promise<Subject | undefined> {
  try {
    // 1. Try finding in the full API/Fallback tree
    const allData: ApiResponse = await fetchAllSubjects();
    for (const categoryKey in allData) {
      const category = allData[categoryKey];

      for (const yearKey in category) {
        const year = category[yearKey];

        for (const semesterKey in year) {
          const subjects: Subject[] = year[semesterKey]; // Subjects for the specific semester, year, and category
          const foundSubject = subjects.find(s => s.subject_id === subjectId);
          if (foundSubject) {
            return foundSubject;
          }
        }
      }
    }

    // 2. If not found in API tree, check historical electives in Redis
    const storedElectivas = await getKnownSubjects();
    const foundStored = storedElectivas.find(s => s.subject_id === subjectId);
    if (foundStored) {
      return foundStored;
    }

    return undefined;
  } catch (error) {
    console.error(`Error fetching subject by ID ${subjectId}:`, error);
    return undefined;
  }
}
