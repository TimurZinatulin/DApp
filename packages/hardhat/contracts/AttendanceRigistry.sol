// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract AttendanceRegistry {
    address public immutable teacher;

    struct Lesson {
        bool exists;
        bool isOpen;
        uint64 startTime;
        uint64 endTime;
        uint32 presentCount;
        string title;
    }

    mapping(uint256 => Lesson) private lessons;
    mapping(uint256 => mapping(address => bool)) private attendance;

    event AttendanceUpdated(
        uint256 indexed lessonId,
        address indexed student,
        bool previousValue,
        bool currentValue,
        address indexed markedBy,
        uint256 timestamp
    );

    modifier onlyTeacher() {
        require(msg.sender == teacher, "ONLY_TEACHER");
        _;
    }

    constructor() {
        teacher = msg.sender;
    }

    function upsertLesson(
        uint256 lessonId,
        uint64 startTime,
        uint64 endTime,
        bool isOpen,
        string calldata title
    ) external onlyTeacher {
        require(lessonId != 0, "LESSON_ID_ZERO");
        require(startTime < endTime, "BAD_TIME_RANGE");

        Lesson storage l = lessons[lessonId];

        if (!l.exists) {
            l.exists = true;
        }

        l.isOpen = isOpen;
        l.startTime = startTime;
        l.endTime = endTime;
        l.title = title;
    }

    function setAttendance(uint256 lessonId, address[] calldata students, bool present) external onlyTeacher {
        Lesson storage l = lessons[lessonId];
        require(l.exists, "LESSON_NOT_FOUND");
        require(l.isOpen, "LESSON_CLOSED");
        require(students.length > 0, "EMPTY_STUDENTS");

        require(block.timestamp >= uint256(l.startTime) && block.timestamp <= uint256(l.endTime), "OUTSIDE_TIME_WINDOW");

        for (uint256 i = 0; i < students.length; i++) {
            address student = students[i];
            require(student != address(0), "ZERO_ADDRESS");

            bool prev = attendance[lessonId][student];
            if (prev == present) {
                continue;
            }

            attendance[lessonId][student] = present;

            if (present) {
                l.presentCount += 1;
            } else {
                l.presentCount -= 1;
            }

            emit AttendanceUpdated(lessonId, student, prev, present, msg.sender, block.timestamp);
        }
    }

    function getLesson(uint256 lessonId)
        external
        view
        returns (bool exists, bool isOpen, uint64 startTime, uint64 endTime, uint32 presentCount, string memory title)
    {
        Lesson storage l = lessons[lessonId];
        return (l.exists, l.isOpen, l.startTime, l.endTime, l.presentCount, l.title);
    }

    function getAttendance(uint256 lessonId, address[] calldata students) external view returns (bool[] memory statuses) {
        statuses = new bool[](students.length);
        for (uint256 i = 0; i < students.length; i++) {
            statuses[i] = attendance[lessonId][students[i]];
        }
        return statuses;
    }
}