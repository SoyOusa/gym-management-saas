
const calculateRenewalEndDate = require("../utils/membershipRenewal");

describe("calculateRenewalEndDate", () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    test("Clamps January 31 to February 28 in a non-leap year", () => {
        jest.useFakeTimers().setSystemTime(
            new Date("2027-01-01T00:00:00.000Z")
        );

        const result = calculateRenewalEndDate(
            new Date("2027-01-31T00:00:00.000Z"),
            1
        );

        expect(result.toISOString()).toBe("2027-02-28T00:00:00.000Z");
    });

    test("Clamps January 31 to February 29 in a leap year", () => {
        jest.useFakeTimers().setSystemTime(
            new Date("2028-01-01T00:00:00.000Z")
        );

        const result = calculateRenewalEndDate(
            new Date("2028-01-31T00:00:00.000Z"),
            1
        );

        expect(result.toISOString()).toBe("2028-02-29T00:00:00.000Z");
    });

    test("Extends February 28 to March 28", () => {
        jest.useFakeTimers().setSystemTime(
            new Date("2027-02-01T00:00:00.000Z")
        );

        const result = calculateRenewalEndDate(
            new Date("2027-02-28T00:00:00.000Z"),
            1
        );

        expect(result.toISOString()).toBe("2027-03-28T00:00:00.000Z");
    });

    test("Extends from today when membership has expired", () => {
        jest.useFakeTimers().setSystemTime(
            new Date("2027-06-15T12:00:00.000Z")
        );

        const result = calculateRenewalEndDate(
            new Date("2027-05-15T12:00:00.000Z"),
            1
        );

        expect(result.toISOString()).toBe("2027-07-15T12:00:00.000Z");
    });

    test("Preserves the existing future expiry date as the renewal base", () => {
        jest.useFakeTimers().setSystemTime(
            new Date("2027-01-01T00:00:00.000Z")
        );

        const result = calculateRenewalEndDate(
            new Date("2027-06-15T10:30:00.000Z"),
            2
        );

        expect(result.toISOString()).toBe("2027-08-15T10:30:00.000Z");
    });

    test("Rejects invalid dates", () => {
        expect(() => calculateRenewalEndDate("invalid-date", 1))
            .toThrow("Invalid membership end date");
    });
});
