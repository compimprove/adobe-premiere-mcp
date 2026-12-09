import { getDefaultBridgeDir } from '../../utils/security.js';

describe('getDefaultBridgeDir', () => {
  it('uses PREMIERE_TEMP_DIR when set, without a trailing separator', () => {
    expect(getDefaultBridgeDir({ PREMIERE_TEMP_DIR: '/custom/bridge/' }, 'darwin')).toBe('/custom/bridge');
    expect(getDefaultBridgeDir({ PREMIERE_TEMP_DIR: 'D:\\bridge\\' }, 'win32')).toBe('D:\\bridge');
  });

  it('keeps a bare root intact', () => {
    expect(getDefaultBridgeDir({ PREMIERE_TEMP_DIR: '/' }, 'darwin')).toBe('/');
    expect(getDefaultBridgeDir({ PREMIERE_TEMP_DIR: 'C:\\' }, 'win32')).toBe('C:\\');
  });

  it('defaults to /tmp/premiere-mcp-bridge on macOS, matching the CEP and UXP panels', () => {
    expect(getDefaultBridgeDir({}, 'darwin')).toBe('/tmp/premiere-mcp-bridge');
  });

  it('defaults to %TEMP%, then %TMP%, then C:\\Temp on Windows, matching the CEP panel', () => {
    expect(getDefaultBridgeDir({ TEMP: 'C:\\Users\\me\\AppData\\Local\\Temp', TMP: 'X:\\tmp' }, 'win32'))
      .toBe('C:\\Users\\me\\AppData\\Local\\Temp\\premiere-mcp-bridge');
    expect(getDefaultBridgeDir({ TMP: 'X:\\tmp' }, 'win32')).toBe('X:\\tmp\\premiere-mcp-bridge');
    expect(getDefaultBridgeDir({}, 'win32')).toBe('C:\\Temp\\premiere-mcp-bridge');
  });

  it('ignores a blank PREMIERE_TEMP_DIR', () => {
    expect(getDefaultBridgeDir({ PREMIERE_TEMP_DIR: '  ' }, 'darwin')).toBe('/tmp/premiere-mcp-bridge');
  });
});
