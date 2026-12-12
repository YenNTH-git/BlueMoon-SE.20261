import { installPreviewTransport } from '../api/client';
import { previewRequest } from './transport';
import './smart.css';

installPreviewTransport(previewRequest);
export { LoginLinks, Registration, RegistrationStatus } from './Registration';
export { default as CashierManagement } from './CashierManagement';
export { default as ApartmentProfile } from './ApartmentProfile';
export { default as TowerScope } from './TowerScope';
