package com.dayflow.app;

import com.getcapacitor.BridgeActivity;
import com.dayflow.app.ocr.TimetableOcrPlugin;
import com.dayflow.app.widget.DayoraWidgetPlugin;
import com.dayflow.app.backup.BackupFilePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TimetableOcrPlugin.class);
        registerPlugin(DayoraWidgetPlugin.class);
        registerPlugin(BackupFilePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
