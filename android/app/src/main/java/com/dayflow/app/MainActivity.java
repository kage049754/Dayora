package com.dayflow.app;

import com.getcapacitor.BridgeActivity;
import com.dayflow.app.ocr.TimetableOcrPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TimetableOcrPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
