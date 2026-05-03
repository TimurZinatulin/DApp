"use client";

import { useMemo, useState } from "react";
import { isAddress } from "viem";
import { useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

function parseAddresses(text: string): `0x${string}`[] {
  return text
    .split(/\r?\n|,|;/g)
    .map(x => x.trim())
    .filter(Boolean)
    .filter(x => isAddress(x))
    .map(x => x as `0x${string}`);
}

export default function AttendanceWritePage() {
  const [lessonId, setLessonId] = useState("1");
  const [title, setTitle] = useState("Lesson topic");
  const [startTime, setStartTime] = useState(""); 
  const [endTime, setEndTime] = useState("");     
  const [isOpen, setIsOpen] = useState(true);

  const [studentsText, setStudentsText] = useState("");
  const [present, setPresent] = useState(true);

  const lessonIdBigInt = useMemo(() => {
    try {
      return BigInt(lessonId || "0");
    } catch {
      return 0n;
    }
  }, [lessonId]);

  const startTimeBigInt = useMemo(() => {
    try {
      return BigInt(startTime || "0");
    } catch {
      return 0n;
    }
  }, [startTime]);

  const endTimeBigInt = useMemo(() => {
    try {
      return BigInt(endTime || "0");
    } catch {
      return 0n;
    }
  }, [endTime]);

  const students = useMemo(() => parseAddresses(studentsText), [studentsText]);

  const { writeContractAsync, isPending } = useScaffoldWriteContract("AttendanceRegistry");

  const [txStatus, setTxStatus] = useState<string>("");

  async function onUpsertLesson() {
    setTxStatus("");
    try {
      setTxStatus("Sending transaction...");
      await writeContractAsync({
        functionName: "upsertLesson",
        args: [lessonIdBigInt, startTimeBigInt, endTimeBigInt, isOpen, title],
      });
      setTxStatus("Transaction sent. Wait for confirmation in wallet / UI.");
    } catch (e: any) {
      setTxStatus(`Error: ${e?.shortMessage || e?.message || String(e)}`);
    }
  }

  async function onSetAttendance() {
    setTxStatus("");
    try {
      setTxStatus("Sending transaction...");
      await writeContractAsync({
        functionName: "setAttendance",
        args: [lessonIdBigInt, students, present],
      });
      setTxStatus("Transaction sent. Wait for confirmation in wallet / UI.");
    } catch (e: any) {
      setTxStatus(`Error: ${e?.shortMessage || e?.message || String(e)}`);
    }
  }

  return (
    <div className="w-full px-4 py-8">
      <div className="mx-auto max-w-4xl flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold">Attendance</h1>
          <div className="text-sm opacity-70">Write transactions to AttendanceRegistry</div>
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
                Один lessonId используется для upsertLesson и setAttendance.
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card bg-base-100 shadow">
            <div className="card-body gap-4">
              <div className="flex items-center justify-between">
                <h2 className="card-title text-lg">Upsert Lesson</h2>
                <div className="badge badge-outline">upsertLesson</div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="label">
                  <span className="label-text font-medium">Title</span>
                </label>
                <input className="input input-bordered w-full" value={title} onChange={e => setTitle(e.target.value)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <label className="label">
                    <span className="label-text font-medium">Start time (unix seconds)</span>
                  </label>
                  <input
                    className="input input-bordered w-full"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    placeholder="например 1735689600"
                    inputMode="numeric"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="label">
                    <span className="label-text font-medium">End time (unix seconds)</span>
                  </label>
                  <input
                    className="input input-bordered w-full"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    placeholder="например 1735693200"
                    inputMode="numeric"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3">
                <input type="checkbox" className="checkbox" checked={isOpen} onChange={e => setIsOpen(e.target.checked)} />
                <span className="text-sm">Lesson is open</span>
              </label>

              <button className="btn btn-primary" onClick={onUpsertLesson} disabled={isPending}>
                {isPending ? "Pending..." : "Upsert lesson"}
              </button>

              <div className="text-xs opacity-70">
                Примечание: если окно времени не покрывает текущий timestamp, setAttendance будет отклонён (OUTSIDE_TIME_WINDOW).
              </div>
            </div>
          </div>

          <div className="card bg-base-100 shadow">
            <div className="card-body gap-4">
              <div className="flex items-center justify-between">
                <h2 className="card-title text-lg">Set Attendance</h2>
                <div className="badge badge-outline">setAttendance</div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="label">
                  <span className="label-text font-medium">Students (addresses)</span>
                </label>
                <textarea
                  className="textarea textarea-bordered w-full min-h-[160px] font-mono text-xs rounded-none"
                  value={studentsText}
                  onChange={e => setStudentsText(e.target.value)}
                  placeholder="0x...\n0x...\n0x..."
                />
                <div className="text-xs opacity-70">
                  Валидные адреса учитываются автоматически. Разделители: перенос строки, запятая, точка с запятой.
                </div>
              </div>

              <label className="flex items-center gap-3">
                <input type="checkbox" className="checkbox" checked={present} onChange={e => setPresent(e.target.checked)} />
                <span className="text-sm">Present (unchecked = absent)</span>
              </label>

              <button className="btn btn-primary" onClick={onSetAttendance} disabled={isPending || students.length === 0}>
                {isPending ? "Pending..." : "Set attendance"}
              </button>

              {students.length === 0 && (
                <div className="alert">
                  <span className="text-sm">Добавьте хотя бы один валидный адрес.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="card bg-base-100 shadow">
          <div className="card-body">
            <div className="text-sm">
              <b>Transaction status:</b> <span className="break-words">{txStatus || "—"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}