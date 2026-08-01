export {};

declare global {
  interface Window {
    electronAPI: {
      pickImageFile: () => Promise<string | null>;
      pickBeadFile: () => Promise<string | null>;
      saveBeadFile: (defaultName?: string) => Promise<string | null>;
      saveExportFile: (defaultName?: string, filterExt?: string, filterName?: string) => Promise<string | null>;
      readFile: (filePath: string) => Promise<string | null>;
      writeFile: (filePath: string, data: string, encoding: 'base64' | 'utf8') => Promise<boolean>;
      readFileJson: (filePath: string) => Promise<any>;
      writeFileJson: (filePath: string, data: any) => Promise<boolean>;
      imageToDataURL: (filePath: string) => Promise<string | null>;
      getAppState: (key: string) => Promise<string | null>;
      setAppState: (key: string, value: string) => Promise<void>;
      getTempPath: () => Promise<string>;
      listBeadProjects: () => Promise<Array<{
        fileName: string; name: string; width: number; height: number;
        totalBeads: number; totalColors: number; createdAt: string;
        paletteId: string; sourceImageBase64: string | null; previewUrl: string | null;
      }>>;
      listShadowProjects: () => Promise<Array<{
        fileName: string; name: string; width: number; height: number;
        totalBeads: number; totalColors: number; createdAt: string; paletteId: string;
      }>>;
      saveProjectToBookshelf: (projectData: any) => Promise<{ fileName: string; filePath: string }>;
      deleteBeadProject: (fileName: string) => Promise<boolean>;
      restoreShadowProject: (fileName: string) => Promise<boolean>;
      permanentDeleteProject: (fileName: string) => Promise<boolean>;
      clearShadow: () => Promise<boolean>;
      getBeadProjectsDir: () => Promise<string>;
      getBlueprintMeta: () => Promise<any>;
      renameBlueprint: (fileName: string, newName: string) => Promise<boolean>;
      setBlueprintTags: (fileName: string, tags: string[]) => Promise<boolean>;
      setBlueprintOrder: (fileNames: string[]) => Promise<boolean>;
      addCategory: (name: string) => Promise<{ id: string; name: string }>;
      deleteCategory: (catId: string) => Promise<boolean>;
      renameCategory: (catId: string, newName: string) => Promise<boolean>;
      checkDuplicateBlueprint: (data: any) => Promise<{ nameCollision: string | null; contentDuplicate: string | null }>;
      writeWorkshopProject: (filePath: string, data: any) => Promise<boolean>;
      // Window controls
      minimizeWindow: () => void;
      maximizeWindow: () => void;
      closeWindow: () => void;
    };
  }
}
