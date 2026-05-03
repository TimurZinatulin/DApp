import { expect } from "chai";
import { deployments, ethers, getNamedAccounts } from "hardhat";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";
import { AttendanceRegistry__factory } from "../typechain-types";

describe("AttendanceRegistry", function () {
  async function deployFixture() {
    await deployments.fixture();

    const { deployer } = await getNamedAccounts();
    const teacher = await ethers.getSigner(deployer);

    const deployment = await deployments.get("AttendanceRegistry");
    const attendanceRegistry = AttendanceRegistry__factory.connect(deployment.address, teacher);

    const signers = await ethers.getSigners();
    const student1 = signers[1];
    const student2 = signers[2];
    const student3 = signers[3];

    return { attendanceRegistry, teacher, student1, student2, student3 };
  }

  async function nowTs(): Promise<number> {
    const latestBlock = await ethers.provider.getBlock("latest");
    return latestBlock!.timestamp;
  }

  it("write: teacher can create lesson and set attendance in batch; reads/counter are correct", async function () {
    const { attendanceRegistry, student1, student2 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 1n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Intro lesson");

    const s1 = await student1.getAddress();
    const s2 = await student2.getAddress();

    await attendanceRegistry.setAttendance(lessonId, [s1, s2], true);

    const lesson = await attendanceRegistry.getLesson(lessonId);
    expect(lesson[0]).to.equal(true); 
    expect(lesson[1]).to.equal(true); 
    expect(lesson[4]).to.equal(2n);   

    const statuses = await attendanceRegistry.getAttendance(lessonId, [s1, s2]);
    expect(statuses).to.deep.equal([true, true]);
  });

  it("event: setAttendance emits AttendanceUpdated with expected args", async function () {
    const { attendanceRegistry, teacher, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 2n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Event test");

    const s1 = await student1.getAddress();
    const markedBy = await teacher.getAddress();

    await expect(attendanceRegistry.setAttendance(lessonId, [s1], true))
      .to.emit(attendanceRegistry, "AttendanceUpdated")
      .withArgs(lessonId, s1, false, true, markedBy, anyValue);
  });

  it("require/revert: non-teacher cannot call write functions", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 3n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await expect(
      attendanceRegistry.connect(student1).upsertLesson(lessonId, startTime, endTime, true, "Nope"),
    ).to.be.revertedWith("ONLY_TEACHER");

    await expect(
      attendanceRegistry.connect(student1).setAttendance(lessonId, [await student1.getAddress()], true),
    ).to.be.revertedWith("ONLY_TEACHER");
  });

  it("upsertLesson: rejects lessonId=0 and bad time range", async function () {
    const { attendanceRegistry } = await deployFixture();

    const now = await nowTs();

    await expect(
      attendanceRegistry.upsertLesson(0n, BigInt(now), BigInt(now + 100), true, "Bad id"),
    ).to.be.revertedWith("LESSON_ID_ZERO");

    await expect(
      attendanceRegistry.upsertLesson(10n, BigInt(now + 100), BigInt(now + 50), true, "Bad time"),
    ).to.be.revertedWith("BAD_TIME_RANGE");
  });

  it("setAttendance: reverts if lesson does not exist", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();
    await expect(
      attendanceRegistry.setAttendance(999n, [await student1.getAddress()], true),
    ).to.be.revertedWith("LESSON_NOT_FOUND");
  });

  it("setAttendance: reverts if lesson is closed", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 4n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    // isOpen = false
    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, false, "Closed lesson");

    await expect(
      attendanceRegistry.setAttendance(lessonId, [await student1.getAddress()], true),
    ).to.be.revertedWith("LESSON_CLOSED");
  });

  it("setAttendance: reverts on empty students list", async function () {
    const { attendanceRegistry } = await deployFixture();

    const now = await nowTs();
    const lessonId = 5n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Empty students");

    await expect(attendanceRegistry.setAttendance(lessonId, [], true)).to.be.revertedWith("EMPTY_STUDENTS");
  });

  it("setAttendance: reverts outside time window", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 6n;

    const startTime = BigInt(now + 200);
    const endTime = BigInt(now + 500);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Future window");

    await expect(
      attendanceRegistry.setAttendance(lessonId, [await student1.getAddress()], true),
    ).to.be.revertedWith("OUTSIDE_TIME_WINDOW");
  });

  it("setAttendance: reverts if any student is zero address", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 7n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Zero address test");

    await expect(
      attendanceRegistry.setAttendance(lessonId, [await student1.getAddress(), ethers.ZeroAddress], true),
    ).to.be.revertedWith("ZERO_ADDRESS");
  });

  it("logic: unmarking attendance decreases presentCount and updates read results", async function () {
    const { attendanceRegistry, student1 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 8n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "Toggle test");

    const s1 = await student1.getAddress();

    await attendanceRegistry.setAttendance(lessonId, [s1], true);

    let lesson = await attendanceRegistry.getLesson(lessonId);
    expect(lesson[4]).to.equal(1n);

    await attendanceRegistry.setAttendance(lessonId, [s1], false);

    lesson = await attendanceRegistry.getLesson(lessonId);
    expect(lesson[4]).to.equal(0n);

    const statuses = await attendanceRegistry.getAttendance(lessonId, [s1]);
    expect(statuses).to.deep.equal([false]);
  });

  it("logic: setting the same value twice does not emit event the second time", async function () {
    const { attendanceRegistry, student2 } = await deployFixture();

    const now = await nowTs();
    const lessonId = 9n;
    const startTime = BigInt(now - 10);
    const endTime = BigInt(now + 3600);

    await attendanceRegistry.upsertLesson(lessonId, startTime, endTime, true, "No-op event test");

    const s2 = await student2.getAddress();

    await expect(attendanceRegistry.setAttendance(lessonId, [s2], true))
      .to.emit(attendanceRegistry, "AttendanceUpdated");

    await expect(attendanceRegistry.setAttendance(lessonId, [s2], true))
      .to.not.emit(attendanceRegistry, "AttendanceUpdated");

    const lesson = await attendanceRegistry.getLesson(lessonId);
    expect(lesson[4]).to.equal(1n);
  });
});