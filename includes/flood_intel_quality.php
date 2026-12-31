<?php
declare(strict_types=1);

/**
 * Penilaian Kualiti & Kesegaran Data untuk API #2 (BanjirWatch).
 * Kira data health score (0-100) berdasarkan:
 * - Kesahan skema rekod
 * - Kesegaran timestamp (cache/live)
 * - Kadar nilai null / kosong
 * - Status fallback aktif atau tidak
 */
function flood_intel_evaluate_quality(
    array $records,
    string $source = 'live',
    bool $stale = false,
    int $cacheAgeSec = 0
): array {
    $total = count($records);
    $requiredKeys = ['station', 'district', 'water_level', 'rainfall_mm', 'status'];

    $schemaValidCount = 0;
    $nullFieldsTotal = 0;
    $possibleFieldsTotal = max(1, $total * count($requiredKeys));

    foreach ($records as $row) {
        if (!is_array($row)) {
            continue;
        }
        $hasAllKeys = true;
        foreach ($requiredKeys as $k) {
            if (!array_key_exists($k, $row)) {
                $hasAllKeys = false;
            }
            if (!isset($row[$k]) || $row[$k] === '') {
                $nullFieldsTotal++;
            }
        }
        if ($hasAllKeys) {
            $schemaValidCount++;
        }
    }

    $schemaScore = $total > 0 ? ($schemaValidCount / $total) * 35 : 0;
    $completenessScore = $total > 0 ? (1 - ($nullFieldsTotal / $possibleFieldsTotal)) * 25 : 0;

    // Kesegaran (max 25 markah)
    if (!$stale && $source === 'live') {
        $freshnessScore = 25;
    } elseif ($cacheAgeSec <= 900) {
        $freshnessScore = 20;
    } elseif ($cacheAgeSec <= 3600) {
        $freshnessScore = 15;
    } elseif ($cacheAgeSec <= 21600) {
        $freshnessScore = 8;
    } else {
        $freshnessScore = 3;
    }

    // Fallback penalti (max 15 markah)
    $fallbackScore = ($source === 'live' && !$stale) ? 15 : 5;

    $score = (int)round(max(0, min(100, $schemaScore + $completenessScore + $freshnessScore + $fallbackScore)));

    if ($score >= 85) {
        $grade = 'A (Excellent)';
    } elseif ($score >= 70) {
        $grade = 'B (Good)';
    } elseif ($score >= 50) {
        $grade = 'C (Degraded / Cached)';
    } else {
        $grade = 'D (Poor / Offline)';
    }

    return [
        'health_score'       => $score,
        'grade'              => $grade,
        'source'             => $source,
        'fallback_active'    => ($source !== 'live' || $stale),
        'stale'              => $stale,
        'cache_age_sec'      => $cacheAgeSec,
        'records_checked'    => $total,
        'schema_valid_ratio' => $total > 0 ? round($schemaValidCount / $total, 3) : 0.0,
        'null_field_ratio'   => $total > 0 ? round($nullFieldsTotal / $possibleFieldsTotal, 3) : 1.0,
        'evaluated_at'       => gmdate('c'),
    ];
}
