/*
 * Exact dialog markup captured from the reference dashboard. Each file is a
 * complete `[role="dialog"]` section (styles stripped; see dialogCss.ts).
 * Keyed by the dashboard card key so `View` resolves directly.
 */

import attendanceInconsistency from './dialogHtml/attendance-inconsistency.html?raw'
import attendanceInconsistencyInfo from './dialogHtml/attendance-inconsistency-info.html?raw'
import busAttendance from './dialogHtml/bus-attendance.html?raw'
import campusAttendance from './dialogHtml/campus-attendance.html?raw'
import distanceDeviation from './dialogHtml/distance-deviation.html?raw'
import distanceDriven from './dialogHtml/distance-driven.html?raw'
import driverCompliance from './dialogHtml/driver-compliance.html?raw'
import expenseSummary from './dialogHtml/expense-summary.html?raw'
import fuelTheft from './dialogHtml/fuel-theft.html?raw'
import insuranceSummary from './dialogHtml/insurance-summary.html?raw'
import permitSummary from './dialogHtml/permit-summary.html?raw'
import pollutionSummary from './dialogHtml/pollution-summary.html?raw'
import safetyRisk from './dialogHtml/safety-risk.html?raw'
import speedDeviation from './dialogHtml/speed-deviation.html?raw'
import totalAttendance from './dialogHtml/total-attendance.html?raw'
import tripStatus from './dialogHtml/trip-status.html?raw'
import vehicleStatus from './dialogHtml/vehicle-status.html?raw'

export const DIALOG_MARKUP: Record<string, string> = {
  bus: busAttendance,
  campus: campusAttendance,
  compliance: driverCompliance,
  distance: distanceDriven,
  'distance-dev': distanceDeviation,
  expense: expenseSummary,
  fuel: fuelTheft,
  inconsistency: attendanceInconsistency,
  insurance: insuranceSummary,
  permit: permitSummary,
  pollution: pollutionSummary,
  safety: safetyRisk,
  speed: speedDeviation,
  total: totalAttendance,
  trip: tripStatus,
  vehicle: vehicleStatus,
}

/** The `Information` popover shown by the Attendance Inconsistency card. */
export const INFO_MARKUP: string = attendanceInconsistencyInfo
