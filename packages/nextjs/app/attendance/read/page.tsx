"use client";

import { useMemo, useState } from "react";
import { isAddress } from "viem";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

function parseAddresses(text: string): `0x${string}`[] {
  return text
    .split(/\r?\n|,|;/g)
    .map(x => x.trim())
    .filter(Boolean)
    .filter(x => isAddress(x))
    .map(x => x as `0x${string}`);
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 py-1">
      <div className="text-sm opacity-70">{label}</div>
      <div className="text-sm font-medium text-right break-words">{value}</div>
    </div>
  );
}

export default function AttendanceReadPage() {
  const [lessonId, setLessonId] = useState<string>("1");
  const [studentsText, setStudentsText] = useState<string>("");

  const lessonIdBigInt = useMemo(() => {
    try {
      return BigInt(lessonId || "0");
    } catch {
      return 0n;
    }
  }, [lessonId]);

  const students = useMemo(() => parseAddresses(studentsText), [studentsText]);

  const { data: lesson, isLoading: lessonLoading } = useScaffoldReadContract({
    contractName: "AttendanceRegistry",
    functionName: "getLesson",
    args: [lessonIdBigInt],
  });

  const { data: statuses, isLoading: statusesLoading } = useScaffoldReadContract({
    contractName: "AttendanceRegistry",
    functionName: "getAttendance",
    args: [lessonIdBigInt, students],
    query: {
      enabled: students.length > 0,
    },
  });

  return (
    <div className="w-full px-4 py-8">
      <div className="mx-auto max-w-4xl flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Attendance</h1>
            <div className="text-sm opacity-70">Read data from AttendanceRegistry</div>
          </div>
        </div>

        <div className="card bg-base-100 shadow">
          <div className="card-body gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <label className="label">
                  <span className="label-text font-medium">Lesson ID</span>
                </label>
                <input
                  className="input input-bordered w-full"
                  value={lessonId}
                  onChange={e => setLessonId(e.target.value)}
                  placeholder="например 1"
                  inputMode="numeric"
                />
              </div>
              <div className="text-xs opacity-70 sm:pb-2">
                Используется для чтения информации о занятии и посещаемости.
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card bg-base-100 shadow">
            <div className="card-body gap-4">
              <div className="flex items-center justify-between">
                <h2 className="card-title text-lg">Lesson Info</h2>
                <div className="badge badge-outline">getLesson</div>
              </div>

              {lessonLoading ? (
                <div className="flex items-center gap-2">
                  <span className="loading loading-spinner loading-sm" />
                  <span className="text-sm">Loading...</span>
                </div>
              ) : lesson ? (
                <div className="divide-y divide-base-200">
                  <InfoRow label="exists" value={String(lesson[0])} />
                  <InfoRow label="isOpen" value={String(lesson[1])} />
                  <InfoRow label="startTime" value={String(lesson[2])} />
                  <InfoRow label="endTime" value={String(lesson[3])} />
                  <InfoRow label="presentCount" value={String(lesson[4])} />
                  <InfoRow label="title" value={String(lesson[5])} />
                </div>
              ) : (
                <div className="text-sm opacity-70">No data</div>
              )}
            </div>
          </div>

          <div className="card bg-base-100 shadow">
            <div className="card-body gap-4">
              <div className="flex items-center justify-between">
                <h2 className="card-title text-lg">Attendance Statuses</h2>
                <div className="badge badge-outline">getAttendance</div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="label">
                  <span className="label-text font-medium">Students (addresses)</span>
                </label>
                <textarea
                  className="textarea textarea-bordered w-full min-h-[140px] font-mono text-xs rounded-none"
                  value={studentsText}
                  onChange={e => setStudentsText(e.target.value)}
                  placeholder="0x...\n0x...\n0x..."
                />
                <div className="text-xs opacity-70">
                  Валидные адреса учитываются автоматически. Разделители: перенос строки, запятая, точка с запятой.
                </div>
              </div>

              {students.length === 0 ? (
                <div className="alert">
                  <span className="text-sm">Введите хотя бы один адрес студента.</span>
                </div>
              ) : statusesLoading ? (
                <div className="flex items-center gap-2">
                  <span className="loading loading-spinner loading-sm" />
                  <span className="text-sm">Loading...</span>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table table-zebra">
                    <thead>
                      <tr>
                        <th className="w-[70%]">Student</th>
                        <th className="text-right">Present</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((addr, i) => (
                        <tr key={addr}>
                          <td className="font-mono text-xs break-all">{addr}</td>
                          <td className="text-right font-medium">{String(statuses?.[i] ?? false)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}