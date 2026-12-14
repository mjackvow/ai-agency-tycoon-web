using UnrealBuildTool;
using System.Collections.Generic;
public class AIAgencyTycoonEditorTarget : TargetRules
{
    public AIAgencyTycoonEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("AIAgencyTycoon");
    }
}
