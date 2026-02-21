
import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppView, TripRequest } from './types';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Earnings from './pages/Earnings';
import Inbox from './pages/Inbox';
import Profile from './pages/Profile';
import ProfileDetail from './pages/ProfileDetail';
import PublicProfile from './pages/PublicProfile';
import EditProfile from './pages/EditProfile';
import Account from './pages/Account';
import Documents from './pages/Documents';
import TripDocuments from './pages/TripDocuments';
import Verification from './pages/Verification';
import Vehicles from './pages/Vehicles';
import AddVehicle from './pages/AddVehicle';
import PayoutInfo from './pages/PayoutInfo';
import ActiveTrip from './pages/ActiveTrip';
import TripAgenda from './pages/TripAgenda';
import TripSupport from './pages/TripSupport';
import TripChat from './pages/TripChat';
import BottomNav from './components/BottomNav';
import { generateTripRequest, preloadCityData } from './services/geminiService';

const STORAGE_KEYS = {
  USER: 'UBER_V5_USER_DATA',
  ONLINE: 'UBER_V5_ONLINE_STATUS',
  IS_LOGGED_IN: 'UBER_V5_AUTH'
};

const WHITE_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [arrowAnimate, setArrowAnimate] = useState(false);
  const [screenSlide, setScreenSlide] = useState(false);

  useEffect(() => {
    // Animação da seta voando ocorre aos 5 segundos
    const arrowTimer = setTimeout(() => setArrowAnimate(true), 5000);
    
    // O slide da tela ocorre aos 7 segundos
    const screenTimer = setTimeout(() => {
      setScreenSlide(true);
      // Callback de finalização após o término da transição CSS
      setTimeout(onComplete, 700);
    }, 7000);

    return () => { 
      clearTimeout(arrowTimer); 
      clearTimeout(screenTimer); 
    };
  }, [onComplete]);

  return (
    <div className={`fixed inset-0 z-[10000] bg-black flex flex-col items-center justify-center transition-transform duration-700 ease-in-out ${screenSlide ? '-translate-x-full' : 'translate-x-0'}`}>
      <div className="flex flex-col items-start gap-2 overflow-hidden px-4 select-none">
        <h1 className="text-white text-[64px] font-black tracking-tighter leading-none">Uber</h1>
        <div className={`transition-all duration-1000 ease-in-out ${arrowAnimate ? 'translate-x-[400%] opacity-0' : 'translate-x-0 opacity-100'}`}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 12H20M20 12L14 6M20 12L14 6M20 12L14 18" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [currentView, setCurrentView] = useState<AppView>(AppView.DASHBOARD);
  const [isOnline, setIsOnline] = useState(false);
  const [hasVerified, setHasVerified] = useState(false); 
  const [newRequest, setNewRequest] = useState<TripRequest | null>(null);
  const [acceptedTrip, setAcceptedTrip] = useState<TripRequest | null>(null);
  const [pendingOnline, setPendingOnline] = useState(false);
  
  const lastRequestIdsRef = useRef<string[]>([]);
  const lastTripIndexRef = useRef<number | undefined>(undefined);
  const isFetchingRef = useRef(false);
  
  const [userData, setUserData] = useState(() => {
    const defaultData = {
      name: 'Motorista Parceiro',
      city: 'São Paulo',
      vehicle: 'Volkswagen Polo',
      licensePlate: 'SHX2H74',
      bankAccount: 'XXXXXXX54',
      language: 'Português (Brasil)',
      profileImage: 'https://images.unsplash.com/photo-1633332755192-727a05c4013d?q=80&w=300&h=300&fit=crop',
      vehicleImage: WHITE_IMAGE,
      tripType: 'UberX',
      rating: 5.00,
      vehicles: [
        {
          id: 'v1',
          name: 'Volkswagen Polo',
          plate: 'SHX2H74',
          image: WHITE_IMAGE,
          active: true
        }
      ]
    };
    const saved = localStorage.getItem(STORAGE_KEYS.USER);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!parsed.vehicles) {
        parsed.vehicles = [{
          id: 'v1',
          name: parsed.vehicle,
          plate: parsed.licensePlate,
          image: parsed.vehicleImage,
          active: true
        }];
      }
      if (!parsed.bankAccount) parsed.bankAccount = 'XXXXXXX54';
      return parsed;
    }
    return defaultData;
  });

  useEffect(() => {
    if (userData.city) {
      preloadCityData(userData.city);
    }
  }, [userData.city]);

  const persistUserData = (newData: any) => {
    setUserData((prev: any) => {
      const updatedMain = { ...prev, ...newData };
      let updatedVehicles = updatedMain.vehicles || prev.vehicles;
      if (newData.vehicleImage || newData.vehicle || newData.licensePlate) {
        updatedVehicles = updatedVehicles.map((v: any) => {
          if (v.active) {
            return {
              ...v,
              name: newData.vehicle || v.name,
              plate: newData.licensePlate || v.plate,
              image: newData.vehicleImage || v.image
            };
          }
          return v;
        });
      }
      const finalState = { ...updatedMain, vehicles: updatedVehicles };
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(finalState));
      return finalState;
    });
    localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true');
    setIsLoggedIn(true);
  };

  const handleSetOnline = (status: boolean) => {
    if (status) {
      if (hasVerified) {
        setIsOnline(true);
      } else {
        setPendingOnline(true);
        setCurrentView(AppView.VERIFICATION);
      }
    } else {
      setIsOnline(false);
      setNewRequest(null);
    }
  };

  const selectVehicle = (id: string) => {
    const updatedVehicles = userData.vehicles.map((v: any) => ({
      ...v,
      active: v.id === id
    }));
    const activeV = updatedVehicles.find((v: any) => v.active);
    persistUserData({ 
      vehicles: updatedVehicles,
      vehicle: activeV.name,
      licensePlate: activeV.plate,
      vehicleImage: activeV.image
    });
  };

  const addVehicle = (name: string, plate: string, image?: string) => {
    const newVehicle = {
      id: `v-${Date.now()}`,
      name,
      plate,
      image: image || WHITE_IMAGE,
      active: false
    };
    persistUserData({ vehicles: [...userData.vehicles, newVehicle] });
  };

  const deleteVehicle = (id: string) => {
    if (userData.vehicles.length <= 1) return;
    const vehicleToDelete = userData.vehicles.find((v: any) => v.id === id);
    const updatedVehicles = userData.vehicles.filter((v: any) => v.id !== id);
    if (vehicleToDelete?.active && updatedVehicles.length > 0) {
      updatedVehicles[0].active = true;
      const newActive = updatedVehicles[0];
      persistUserData({ 
        vehicles: updatedVehicles,
        vehicle: newActive.name,
        licensePlate: newActive.plate,
        vehicleImage: newActive.image
      });
    } else {
      persistUserData({ vehicles: updatedVehicles });
    }
  };

  const handleVerificationSuccess = () => {
    setHasVerified(true);
    if (pendingOnline) {
      setIsOnline(true);
      setPendingOnline(false);
    }
    setCurrentView(AppView.DASHBOARD);
  };

  const handleSetView = (view: AppView) => {
    setCurrentView(view);
  };

  useEffect(() => {
    let timer: any;
    const triggerDispatch = async () => {
      if (!isOnline || newRequest || acceptedTrip || isFetchingRef.current) return;
      isFetchingRef.current = true;
      try {
        const generated = await generateTripRequest(userData.city, userData.tripType, lastTripIndexRef.current);
        if (isOnline && !newRequest && !acceptedTrip && !lastRequestIdsRef.current.includes(generated.id)) {
          setNewRequest(generated as unknown as TripRequest);
          lastRequestIdsRef.current = [generated.id, ...lastRequestIdsRef.current.slice(0, 10)];
          lastTripIndexRef.current = (generated as any).index;
        }
      } catch (e) { console.error(e); } finally { isFetchingRef.current = false; }
    };
    if (isOnline && !newRequest && !acceptedTrip) timer = setTimeout(triggerDispatch, 14000);
    return () => clearTimeout(timer);
  }, [isOnline, newRequest, acceptedTrip, userData.city, userData.tripType]);

  const renderView = () => {
    if (!isLoggedIn) {
      if (currentView === AppView.REGISTER) return <Register onBack={() => handleSetView(AppView.LOGIN)} onComplete={(data) => { persistUserData(data); handleSetView(AppView.DASHBOARD); }} />;
      return <Login onLogin={() => { setIsLoggedIn(true); return true; }} onRegister={() => handleSetView(AppView.REGISTER)} />;
    }

    return (
      <>
        <div className={`absolute inset-0 ${currentView === AppView.DASHBOARD ? 'z-10 visible' : 'z-0 invisible pointer-events-none'}`}>
          <Dashboard 
            isOnline={isOnline} 
            setIsOnline={handleSetOnline} 
            activeRequest={newRequest} 
            onAccept={() => {
              if (newRequest) {
                setAcceptedTrip(newRequest);
                setNewRequest(null);
                setCurrentView(AppView.ACTIVE_TRIP);
              }
            }} 
            onDecline={() => setNewRequest(null)} 
            userCity={userData.city} 
            currentView={currentView} 
          />
        </div>

        <div className={`absolute inset-0 z-50 bg-white ${currentView === AppView.ACTIVE_TRIP ? 'visible' : 'invisible pointer-events-none'}`}>
          {acceptedTrip && (
            <ActiveTrip 
              trip={acceptedTrip} 
              onEndTrip={() => {
                setAcceptedTrip(null);
                setCurrentView(AppView.DASHBOARD);
              }} 
              onOpenAgenda={() => setCurrentView(AppView.TRIP_AGENDA)}
              userCity={userData.city} 
            />
          )}
        </div>

        <AnimatePresence>
          {currentView === AppView.TRIP_AGENDA && acceptedTrip && (
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-[60] bg-white"
            >
              <TripAgenda 
                trip={acceptedTrip} 
                onBack={() => setCurrentView(AppView.ACTIVE_TRIP)}
                onStopNewRequests={() => {
                  // Logic to stop new requests could be added here
                  setCurrentView(AppView.ACTIVE_TRIP);
                }}
                onOpenSupport={() => setCurrentView(AppView.TRIP_SUPPORT)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {currentView === AppView.TRIP_SUPPORT && acceptedTrip && (
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-[70] bg-white"
            >
              <TripSupport 
                trip={acceptedTrip} 
                onBack={() => setCurrentView(AppView.TRIP_AGENDA)}
                onCancelTrip={() => {
                  setAcceptedTrip(null);
                  setCurrentView(AppView.DASHBOARD);
                }}
                onOpenChat={() => setCurrentView(AppView.TRIP_CHAT)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {currentView === AppView.TRIP_CHAT && acceptedTrip && (
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute inset-0 z-[80] bg-white"
            >
              <TripChat 
                trip={acceptedTrip} 
                onBack={() => setCurrentView(AppView.TRIP_SUPPORT)}
              />
            </motion.div>
          )}
        </AnimatePresence>
        
        <div className={`absolute inset-0 bg-white ${currentView === AppView.EARNINGS ? 'z-10 visible' : 'z-0 invisible pointer-events-none'}`}>
          <Earnings />
        </div>

        <div className={`absolute inset-0 bg-white ${currentView === AppView.INBOX ? 'z-10 visible' : 'z-0 invisible pointer-events-none'}`}>
          <Inbox />
        </div>

        <div className={`absolute inset-0 bg-white ${currentView === AppView.PROFILE ? 'z-10 visible' : 'z-0 invisible pointer-events-none'}`}>
          <Profile userName={userData.name} profileImage={userData.profileImage} onLogout={() => { localStorage.clear(); setIsLoggedIn(false); setCurrentView(AppView.LOGIN); }} onDetail={() => handleSetView(AppView.PROFILE_DETAIL)} onEdit={() => handleSetView(AppView.EDIT_PROFILE)} onAccount={() => handleSetView(AppView.ACCOUNT)} onBack={() => handleSetView(AppView.DASHBOARD)} />
        </div>

        {currentView === AppView.VERIFICATION && (
          <div className="absolute inset-0 z-[100] bg-white">
            <Verification onContinue={handleVerificationSuccess} onCancel={() => setCurrentView(AppView.DASHBOARD)} profileImage={userData.profileImage} />
          </div>
        )}
        {currentView === AppView.PROFILE_DETAIL && (
          <div className="absolute inset-0 z-50 bg-white">
            <ProfileDetail userName={userData.name} profileImage={userData.profileImage} onBack={() => handleSetView(AppView.PROFILE)} onPublicProfile={() => handleSetView(AppView.PUBLIC_PROFILE)} />
          </div>
        )}
        {currentView === AppView.PUBLIC_PROFILE && (
          <div className="absolute inset-0 z-50 bg-white">
            <PublicProfile userName={userData.name} profileImage={userData.profileImage} city={userData.city} vehicle={userData.vehicle} language={userData.language} onBack={() => handleSetView(AppView.PROFILE_DETAIL)} />
          </div>
        )}
        {currentView === AppView.EDIT_PROFILE && (
          <div className="absolute inset-0 z-50 bg-white">
            <EditProfile 
              userData={userData} 
              onSave={(data) => { 
                persistUserData(data); 
                handleSetView(AppView.PROFILE); 
              }} 
              onDeleteVehicle={() => {
                const activeId = userData.vehicles.find((v: any) => v.active)?.id;
                if (activeId) {
                  deleteVehicle(activeId);
                  handleSetView(AppView.PROFILE);
                }
              }}
              onBack={() => handleSetView(AppView.PROFILE)} 
            />
          </div>
        )}
        {currentView === AppView.ACCOUNT && (
          <div className="absolute inset-0 z-50 bg-white">
            <Account vehicleName={userData.vehicle} licensePlate={userData.licensePlate} vehicleImage={userData.vehicleImage} onBack={() => handleSetView(AppView.PROFILE)} onLogout={() => { localStorage.clear(); setIsLoggedIn(false); setCurrentView(AppView.LOGIN); }} onDocuments={() => handleSetView(AppView.DOCUMENTS)} onVehicles={() => handleSetView(AppView.VEHICLES)} onPayoutInfo={() => handleSetView(AppView.PAYOUT_INFO)} />
          </div>
        )}
        {currentView === AppView.PAYOUT_INFO && (
          <div className="absolute inset-0 z-50 bg-white">
            <PayoutInfo bankAccount={userData.bankAccount} onBack={() => handleSetView(AppView.ACCOUNT)} />
          </div>
        )}
        {currentView === AppView.VEHICLES && (
          <div className="absolute inset-0 z-50 bg-white">
            <Vehicles vehicles={userData.vehicles} onBack={() => handleSetView(AppView.ACCOUNT)} onAddVehicle={() => handleSetView(AppView.ADD_VEHICLE)} onSelectVehicle={selectVehicle} onDeleteVehicle={deleteVehicle} />
          </div>
        )}
        {currentView === AppView.ADD_VEHICLE && (
          <div className="absolute inset-0 z-50 bg-white">
            <AddVehicle onBack={() => handleSetView(AppView.VEHICLES)} onAdd={(name, plate, img) => { addVehicle(name, plate, img); handleSetView(AppView.VEHICLES); }} />
          </div>
        )}
        {currentView === AppView.DOCUMENTS && (
          <div className="absolute inset-0 z-50 bg-white">
            <Documents onBack={() => handleSetView(AppView.ACCOUNT)} onViewAll={() => handleSetView(AppView.TRIP_DOCUMENTS)} />
          </div>
        )}
        {currentView === AppView.TRIP_DOCUMENTS && (
          <div className="absolute inset-0 z-50 bg-white">
            <TripDocuments onBack={() => handleSetView(AppView.DOCUMENTS)} />
          </div>
        )}
      </>
    );
  };

  const showNav = isLoggedIn && !isOnline && [AppView.DASHBOARD, AppView.EARNINGS, AppView.INBOX, AppView.PROFILE].includes(currentView);

  return (
    <div className="h-screen w-full flex flex-col bg-white relative overflow-hidden">
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
      <main className="flex-1 relative bg-white overflow-hidden">{renderView()}</main>
      {showNav && <BottomNav currentView={currentView} setView={handleSetView} />}
    </div>
  );
};

export default App;
