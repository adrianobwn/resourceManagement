package com.resourceManagement.model.enums;

public enum ResourceLevel {
    ABT,
    BT,
    SBT,
    CEO;

    /** Hanya level di atas ABT yang boleh menjadi Reporting Manager. */
    public boolean canBeReportingManager() {
        return this != ABT;
    }
}
